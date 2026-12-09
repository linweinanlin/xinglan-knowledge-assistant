export function checkResult(testCase, result) {
  const correctStatus = result.status === testCase.expectedStatus;
  const prose = (Array.isArray(result.claims) && result.claims.length
    ? result.claims.map((claim) => claim.text || '').join('\n')
    : result.answer.replace(/\[\d+\]/g, '')).replace(/\s+/g, '');
  const expectedFacts = testCase.expectedFacts.every((fact) => prose.includes(fact.replace(/\s+/g, '')));
  const references = result.status === 'answered'
    ? Array.isArray(result.claims) && result.claims.length > 0 && result.claims.every((claim) =>
      claim.citations.length > 0 && claim.citations.every((citation) =>
        citation.quote.length >= 4 && result.sources.some((source) => source.id === citation.sourceId && source.text.includes(citation.quote))))
    : result.status === 'insufficient_evidence' && result.claims.length === 0 && result.sources.length === 0;
  return { correctStatus, expectedFacts, references, passed: correctStatus && expectedFacts && references };
}
export function summarize(records) {
  const byCategory = {};
  for (const row of records) {
    const group = byCategory[row.category] ||= { total: 0, passed: 0 };
    group.total++;
    if (row.enhanced.checks?.passed) group.passed++;
  }
  return { total: records.length, passed: records.filter((r) => r.enhanced.checks?.passed).length, byCategory };
}
