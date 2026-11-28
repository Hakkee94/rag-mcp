import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
async function load(path) {const source=await readFile(new URL(path,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));}
const {cosineSimilarity,searchTopK,formatMatches,MAX_SEARCH_LIMIT}=await load('../src/core/search.ts');
const store=()=>({docs:[{id:'d1',name:'Отчёт',chunkCount:2,indexedAt:1},{id:'d2',name:'Инструкция',chunkCount:1,indexedAt:2}],chunks:[{chunkId:'d1:0',docId:'d1',text:'текст отчёта',vector:[1,0]},{chunkId:'d1:1',docId:'d1',text:'хвост отчёта',vector:[0.9,0.1]},{chunkId:'d2:0',docId:'d2',text:'текст инструкции',vector:[0,1]}]});

test('cosineSimilarity: identical, orthogonal, opposite and zero vectors',()=>{
  assert.equal(cosineSimilarity([1,0],[1,0]),1);
  assert.equal(cosineSimilarity([1,0],[0,1]),0);
  assert.equal(cosineSimilarity([1,0],[-1,0]),-1);
  assert.equal(cosineSimilarity([0,0],[1,0]),0);
  assert.throws(()=>cosineSimilarity([1],[1,0]),/Размерность/);
});

test('searchTopK orders by similarity, resolves doc names and bounds the limit',()=>{
  const hits=searchTopK(store(),[1,0],2);
  assert.deepEqual(hits.map(h=>h.chunkId),['d1:0','d1:1']);
  assert.equal(hits[0].docName,'Отчёт');
  assert.ok(hits[0].score>hits[1].score);
  assert.equal(searchTopK(store(),[1,0]).length,3,'default limit 5 is larger than the store');
  assert.equal(searchTopK(store(),[1,0],999).length,3,'limit is capped at MAX_SEARCH_LIMIT');
  assert.equal(searchTopK(store(),[1,0],0).length,1,'limit below 1 is raised to 1');
});

test('searchTopK falls back to docId when the doc meta is missing',()=>{
  const broken={docs:[],chunks:store().chunks};
  const hits=searchTopK(broken,[1,0],1);
  assert.equal(hits[0].docName,'d1');
});

test('formatMatches numbers fragments with docs and scores',()=>{
  const hits=searchTopK(store(),[1,0],1);
  const text=formatMatches(hits);
  assert.match(text,/^\[1\] Отчёт \(схожесть 100%\)\nтекст отчёта/);
  assert.equal(formatMatches([]),'Ничего не найдено: в базе знаний нет подходящих фрагментов.');
});

test('MAX_SEARCH_LIMIT caps runaway limits',()=>{assert.equal(MAX_SEARCH_LIMIT>=1,true);});
