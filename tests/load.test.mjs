import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
async function load(path) {const source=await readFile(new URL(path,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));}
const {parseIndex}=await load('../src/core/load.ts');
const index=()=>JSON.stringify({docs:[{id:'d1',name:'Отчёт',chunkCount:1,indexedAt:1}],chunks:[{chunkId:'d1:0',docId:'d1',text:'текст',vector:[1,0]}]});

test('parseIndex restores a valid store',()=>{
  const store=parseIndex(index());
  assert.ok(store);
  assert.equal(store.docs.length,1);
  assert.equal(store.chunks.length,1);
});

test('parseIndex rejects broken json and wrong shapes',()=>{
  assert.equal(parseIndex('not json{'),null);
  assert.equal(parseIndex('{}'),null);
  assert.equal(parseIndex('null'),null);
});

test('parseIndex drops NaN vectors, non-number vectors and dangling chunks',()=>{
  const broken=JSON.stringify({
    docs:[{id:'d1',name:'Отчёт',chunkCount:3,indexedAt:1}],
    chunks:[
      {chunkId:'a',docId:'d1',text:'ok',vector:[1,0]},
      {chunkId:'b',docId:'missing',text:'без документа',vector:[1]},
      {chunkId:'c',docId:'d1',text:'NaN -> null в JSON',vector:[null,0]},
      {chunkId:'d',docId:'d1',text:'строковый вектор',vector:['1','0']},
      {chunkId:'e',docId:'d1',vector:[1,0]},
    ],
  });
  const store=parseIndex(broken);
  assert.deepEqual(store.chunks.map(c=>c.chunkId),['a']);
});
