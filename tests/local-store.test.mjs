import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as store from '../utils/local-knowledge-store.ts';

test('local retrieval ranks actual vectors and repeated writes do not duplicate sources',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'evidence-rag-'));
  try {
    const path=join(dir,'vectors.json');
    const docs=[{id:'a',content:'A',metadata:{title:'A'},embedding:[1,0]},{id:'b',content:'B',metadata:{title:'B'},embedding:[0,1]}];
    await store.saveLocalKnowledge(path,'model-x',docs);
    await store.saveLocalKnowledge(path,'model-x',docs);
    const found=await store.searchLocalKnowledge(path,'model-x',[0,1],6);
    assert.equal(found.length,2);assert.equal(found[0].id,'b');assert.equal(found[0].similarity,1);
    await assert.rejects(()=>store.searchLocalKnowledge(path,'different-model',[0,1],6),/重新导入/);
    await assert.rejects(()=>store.searchLocalKnowledge(path,'model-x',[1,0,0],6),/dimension/i);
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('an uninitialized local store returns no fabricated evidence',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'evidence-rag-'));
  try {assert.deepEqual(await store.searchLocalKnowledge(join(dir,'none.json'),'x',[1,0],6),[]);}
  finally {await rm(dir,{recursive:true,force:true});}
});
