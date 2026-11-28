import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile} from 'node:fs/promises';
async function load(path) {const source=await readFile(new URL(path,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});return import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));}
const {embedQuery}=await load('../src/core/embed.ts');
const config={base:'http://127.0.0.1:11434/v1',model:'nomic-embed-text',apiKey:''};

test('embedQuery posts model and input, returns the vector',async()=>{
  const original=globalThis.fetch;let captured;
  try{
    globalThis.fetch=async(url,init)=>{captured={url,init};return Response.json({data:[{embedding:[0.1,0.2,0.3],index:0}]});};
    const vector=await embedQuery('что такое rag',config);
    assert.deepEqual(vector,[0.1,0.2,0.3]);
    assert.equal(captured.url,'http://127.0.0.1:11434/v1/embeddings');
    assert.deepEqual(JSON.parse(captured.init.body),{model:'nomic-embed-text',input:['что такое rag']});
    assert.equal(captured.init.headers.Authorization,undefined);
  }finally{globalThis.fetch=original;}
});

test('embedQuery sends the bearer token when a key is set',async()=>{
  const original=globalThis.fetch;let captured;
  try{
    globalThis.fetch=async(url,init)=>{captured={url,init};return Response.json({data:[{embedding:[1],index:0}]});};
    await embedQuery('x',{...config,apiKey:'secret'});
    assert.equal(captured.init.headers.Authorization,'Bearer secret');
  }finally{globalThis.fetch=original;}
});

test('embedQuery maps upstream errors',async()=>{
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async()=>new Response('no',{status:401});
    await assert.rejects(()=>embedQuery('x',config),error=>error.message.includes('EMBED_API_KEY')&&error.status===401);
    globalThis.fetch=async()=>new Response('no',{status:500});
    await assert.rejects(()=>embedQuery('x',config),/недоступен/);
  }finally{globalThis.fetch=original;}
});

test('embedQuery wraps network failures into a readable message',async()=>{
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async()=>{throw new TypeError('fetch failed');};
    await assert.rejects(()=>embedQuery('x',config),error=>error.status===502&&/недоступен по адресу/.test(error.message));
  }finally{globalThis.fetch=original;}
});

test('embedQuery rejects malformed embeddings',async()=>{
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async()=>Response.json({data:[]});
    await assert.rejects(()=>embedQuery('x',config),/неожиданный формат/);
    globalThis.fetch=async()=>Response.json({data:[{embedding:['x'],index:0}]});
    await assert.rejects(()=>embedQuery('x',config),/нечисловой вектор/);
  }finally{globalThis.fetch=original;}
});
