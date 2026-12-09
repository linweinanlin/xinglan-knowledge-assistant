import assert from 'node:assert/strict';
import test from 'node:test';
import * as evaluation from '../scripts/evaluation-lib.mjs';
import { readFileSync } from 'node:fs';

test('evaluation flags an invented quote despite a plausible answer',()=>{
  const check=evaluation.checkResult({expectedStatus:'answered',expectedFacts:['12']},{status:'answered',answer:'保修12个月',claims:[{text:'保修12个月',citations:[{sourceId:'S1',quote:'never existed'}]}],sources:[{id:'S1',text:'保修12个月'}]});
  assert.equal(check.expectedFacts,true);assert.equal(check.references,false);assert.equal(check.passed,false);
});
test('citation numbers cannot satisfy a required factual number',()=>{
  const check=evaluation.checkResult({expectedStatus:'answered',expectedFacts:['2']},{status:'answered',answer:'请查阅产品说明。[2]',claims:[{text:'请查阅产品说明。',citations:[{sourceId:'S2',quote:'请查阅产品说明。'}]}],sources:[{id:'S2',text:'请查阅产品说明。'}]});
  assert.equal(check.expectedFacts,false);
});
test('battery fixture rejects the opposite meaning even when a negation appears elsewhere',()=>{
  const cases=JSON.parse(readFileSync(new URL('../evaluation/cases.json',import.meta.url),'utf8'));
  const battery=cases.find(x=>x.id==='followup-4');
  const check=evaluation.checkResult(battery,{status:'answered',answer:'星澜 B 内置电池，不需要插电。[1]',claims:[{text:'星澜 B 内置电池，不需要插电。',citations:[{sourceId:'S1',quote:'内置电池，不需要插电。'}]}],sources:[{id:'S1',text:'内置电池，不需要插电。'}]});
  assert.equal(check.expectedFacts,false);
});
test('evaluation scores missing-evidence cases separately from answer cases',()=>{
  const check=evaluation.checkResult({expectedStatus:'insufficient_evidence',expectedFacts:[]},{status:'insufficient_evidence',answer:'无法确认',claims:[],sources:[]});
  assert.equal(check.passed,true);
  const summary=evaluation.summarize([{category:'uncovered',enhanced:{checks:check}}]);
  assert.deepEqual(summary,{total:1,passed:1,byCategory:{uncovered:{total:1,passed:1}}});
});
