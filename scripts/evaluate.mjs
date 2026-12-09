import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { checkResult, summarize } from './evaluation-lib.mjs';

const base = process.env.KNOWLEDGE_API_URL || 'http://127.0.0.1:3100';
const output = process.argv[2] || 'evaluation/latest-results.json';
const cases = JSON.parse(await readFile(new URL('../evaluation/cases.json', import.meta.url), 'utf8'));
async function request(endpoint, payload) {
  const response = await fetch(`${base}/api/knowledge/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(150000) });
  const result = await response.json();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${result.error}`);
  return result;
}
const status = await (await fetch(`${base}/api/knowledge/status`)).json();
if (!status.configured) { console.error('Configuration missing:', status.missing.join(', ')); process.exit(1); }
await request('ingest', {});
const records = [];
for (const item of cases) {
  const payload = { question: item.question, history: item.history };
  let baseline, enhanced;
  try { baseline = await request('baseline', payload); } catch (error) { baseline = { error: error.message }; }
  try { enhanced = await request('ask', payload); enhanced.checks = checkResult(item, enhanced); }
  catch (error) { enhanced = { error: error.message, checks: { passed: false } }; }
  records.push({ ...item, baseline, enhanced });
  console.log(`${item.id}: ${enhanced.checks.passed ? 'PASS' : 'FAIL'}${enhanced.error ? ' (service error)' : ''}`);
}
const report = { runAt: new Date().toISOString(), configuration: status, baselineDefinition: 'Controlled baseline: upstream answer prompt + 50-character source preview; same model, corpus, top-6 retrieval and follow-up rewrite. Not an untouched upstream-endpoint benchmark.', metricDefinition: 'Fixture status, required unit/polarity phrases on claim prose (excluding citation markers), and reference existence/verbatim quote checks. Not factual-accuracy or semantic-entailment scoring.', summary: summarize(records), records };
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report.summary));
if (records.some((r) => r.baseline.error || r.enhanced.error || !r.enhanced.checks.passed)) process.exitCode = 1;
