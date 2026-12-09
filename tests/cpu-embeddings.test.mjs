import assert from 'node:assert/strict';
import test from 'node:test';
import * as embedding from '../utils/cpu-embeddings.ts';

test('CPU embedding adapter rejects blank texts before model loading',async()=>{
  assert.equal(typeof embedding.embedLocally,'function','CPU embedding adapter is missing');
  await assert.rejects(()=>embedding.embedLocally(['  ']),/text/i);
});
