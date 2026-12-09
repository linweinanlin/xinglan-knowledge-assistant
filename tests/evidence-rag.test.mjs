import assert from 'node:assert/strict';
import test from 'node:test';
import * as rag from '../utils/evidence-rag.ts';

const source = { id: 'S1', documentId: 'a-warranty', title: '产品 A 说明', section: '保修', text: '产品 A 主机保修 12 个月。配件保修 3 个月。' };
const valid = { status: 'answered', claims: [{ text: '主机保修 12 个月。', citations: [{ sourceId: 'S1', quote: '产品 A 主机保修 12 个月。' }] }] };
const deps = (extra = {}) => ({ rewrite: async (q) => q, retrieve: async () => [source], generate: async () => valid, ...extra });

test('rejects blank and oversized questions before calling a provider', async () => {
  assert.equal(typeof rag.askKnowledge, 'function', 'evidence API is missing');
  for (const question of ['', '  ', 'x'.repeat(2001)]) {
    await assert.rejects(() => rag.askKnowledge({ question, history: [] }, deps()), /question/i);
  }
});
test('returns complete evidence and independent stable response IDs', async () => {
  const a = await rag.askKnowledge({ question: '主机保修多久？', history: [] }, deps());
  const b = await rag.askKnowledge({ question: '主机保修多久？', history: [] }, deps());
  assert.equal(a.status, 'answered');
  assert.match(a.answer, /\[1\]/);
  assert.deepEqual(a.sources, [source]);
  assert.equal(a.claims[0].citations[0].quote, '产品 A 主机保修 12 个月。');
  assert.notEqual(a.id, b.id);
  assert.ok(a.elapsedMs >= 0);
});
test('rewrites followups with history before retrieving new evidence', async () => {
  const history = [{role:'user',content:'产品 A 主机保修多久？'}, {role:'assistant',content:'12 个月。'}];
  const result = await rag.askKnowledge({question:'那配件呢？',history}, deps({
    rewrite: async (q, h) => { assert.equal(q,'那配件呢？'); assert.deepEqual(h,history); return '产品 A 配件保修多久？'; },
    retrieve: async (q) => { assert.equal(q,'产品 A 配件保修多久？'); return [source]; },
  }));
  assert.equal(result.standaloneQuestion,'产品 A 配件保修多久？');
});
test('does not call generation when retrieval has no usable evidence', async () => {
  const result = await rag.askKnowledge({question:'能上门维修吗？',history:[]}, deps({retrieve:async()=>[],generate:async()=>{throw new Error('must not generate');}}));
  assert.equal(result.status,'insufficient_evidence');
  assert.deepEqual(result.sources,[]);
  assert.deepEqual(result.claims,[]);
});
test('repairs an unknown source once without exposing the invalid answer', async () => {
  let attempts=0;
  const result = await rag.askKnowledge({question:'保修？',history:[]},deps({generate:async (_q,_s,feedback)=>{
    attempts++;
    if(attempts===1) return {status:'answered',claims:[{text:'bad',citations:[{sourceId:'S9',quote:'伪造原文'}]}]};
    assert.ok(feedback); return valid;
  }}));
  assert.equal(result.status,'answered'); assert.equal(attempts,2); assert.doesNotMatch(result.answer,/bad/);
});
test('rejects fabricated quotes, blank claims and uncited claims after at most one repair',async()=>{
  for (const claims of [
    [{text:'保修一辈子',citations:[{sourceId:'S1',quote:'保修一辈子'}]}],
    [{text:'保修一辈子',citations:[]}],
    [{text:'  ',citations:[{sourceId:'S1',quote:'产品 A'}]}],
    [{text:'x',citations:[{sourceId:'S1',quote:''}]}],
  ]) {
    let attempts=0;
    const result=await rag.askKnowledge({question:'保修？',history:[]},deps({generate:async()=>{attempts++;return {status:'answered',claims};}}));
    assert.equal(result.status,'verification_failed'); assert.equal(attempts,2);
    assert.deepEqual(result.claims,[]); assert.deepEqual(result.sources,[]);
  }
});
test('model insufficient-evidence judgment cannot smuggle uncited claims',async()=>{
  const result=await rag.askKnowledge({question:'上门？',history:[]},deps({generate:async()=>({status:'insufficient_evidence',claims:[{text:'胡说',citations:[]}]})}));
  assert.equal(result.status,'insufficient_evidence');assert.deepEqual(result.claims,[]);assert.doesNotMatch(result.answer,/胡说/);
});
test('provider failure stays an error instead of a fabricated answer',async()=>{
  await assert.rejects(()=>rag.askKnowledge({question:'保修？',history:[]},deps({retrieve:async()=>{throw new Error('provider unavailable');}})),/provider unavailable/);
});
