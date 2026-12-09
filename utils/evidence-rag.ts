/** Provider-independent evidence policy. Existence/quote checks are not entailment checks. */
export type HistoryTurn = { role: "user" | "assistant"; content: string };
export type EvidenceSource = {
  id: string;
  documentId: string;
  title: string;
  section: string;
  text: string;
};
export type Citation = { sourceId: string; quote: string };
export type Claim = { text: string; citations: Citation[] };
export type KnowledgeInput = { question: string; history: HistoryTurn[] };
export type KnowledgeResult = {
  id: string;
  status: "answered" | "insufficient_evidence" | "verification_failed";
  answer: string;
  claims: Claim[];
  sources: EvidenceSource[];
  standaloneQuestion: string;
  elapsedMs: number;
};
export type KnowledgeDependencies = {
  rewrite: (question: string, history: HistoryTurn[]) => Promise<string>;
  retrieve: (question: string) => Promise<EvidenceSource[]>;
  generate: (question: string, sources: EvidenceSource[], feedback?: string) => Promise<unknown>;
};

export class InputError extends Error {}
export function parseKnowledgeInput(value: unknown): KnowledgeInput {
  const input = value as Partial<KnowledgeInput> | null;
  if (!input || typeof input.question !== "string" || !input.question.trim() || input.question.length > 2000) {
    throw new InputError("question must contain 1–2000 characters");
  }
  const history = input.history ?? [];
  if (!Array.isArray(history) || history.length > 20 || history.some((turn) =>
    !turn || !["user", "assistant"].includes(turn.role) || typeof turn.content !== "string" || turn.content.length > 6000,
  )) throw new InputError("history must contain at most 20 user/assistant turns");
  return { question: input.question.trim(), history };
}

function checkedClaims(value: unknown, sources: EvidenceSource[]): Claim[] | null {
  const result = value as { status?: string; claims?: Claim[] } | null;
  if (!result || result.status !== "answered" || !Array.isArray(result.claims) || result.claims.length === 0 || result.claims.length > 8) return null;
  const byId = new Map(sources.map((source) => [source.id, source]));
  for (const claim of result.claims) {
    if (!claim || typeof claim.text !== "string" || !claim.text.trim() || claim.text.length > 1500 || /\[\d+\]/.test(claim.text) || !Array.isArray(claim.citations) || !claim.citations.length || claim.citations.length > 6) return null;
    for (const citation of claim.citations) {
      if (!citation || typeof citation.sourceId !== "string" || typeof citation.quote !== "string" || citation.quote.trim().length < 4 || !byId.get(citation.sourceId)?.text.includes(citation.quote)) return null;
    }
  }
  return result.claims.map((claim) => ({ text: claim.text.trim(), citations: claim.citations.map(({ sourceId, quote }) => ({ sourceId, quote })) }));
}

export async function askKnowledge(raw: unknown, deps: KnowledgeDependencies): Promise<KnowledgeResult> {
  const started = performance.now();
  const { question, history } = parseKnowledgeInput(raw);
  const rewritten = history.length ? await deps.rewrite(question, history) : question;
  if (typeof rewritten !== "string" || !rewritten.trim() || rewritten.length > 3000) throw new Error("Invalid rewritten question");
  const standaloneQuestion = rewritten.trim();
  const retrieved = await deps.retrieve(standaloneQuestion);
  const sources = retrieved.filter((s) => s.text.trim()).slice(0, 6);
  if (new Set(sources.map((s) => s.id)).size !== sources.length) throw new Error("Duplicate source IDs");
  const finish = (status: KnowledgeResult["status"], claims: Claim[] = []): KnowledgeResult => {
    const used = sources.filter((s) => claims.some((c) => c.citations.some((ref) => ref.sourceId === s.id)));
    const answer = status === "answered"
      ? claims.map((claim) => `${claim.text} ${[...new Set(claim.citations.map((c) => `[${used.findIndex((s) => s.id === c.sourceId) + 1}]`))].join("")}`).join("\n\n")
      : status === "insufficient_evidence" ? "现有资料无法确认这个问题，请补充相关产品说明或联系人工核实。" : "本次回答未通过引用校验，请重试或查看原文确认。";
    return { id: crypto.randomUUID(), status, answer, claims, sources: used, standaloneQuestion, elapsedMs: Math.round(performance.now() - started) };
  };
  if (!sources.length) return finish("insufficient_evidence");
  for (let attempt = 0; attempt < 2; attempt++) {
    const draft = await deps.generate(standaloneQuestion, sources, attempt ? "上次回答的来源编号或原文引用无效。请只使用给定来源，逐字引用原文；无法支持则返回 insufficient_evidence。" : undefined);
    if ((draft as { status?: string } | null)?.status === "insufficient_evidence") return finish("insufficient_evidence");
    const claims = checkedClaims(draft, sources);
    if (claims) return finish("answered", claims);
  }
  return finish("verification_failed");
}
