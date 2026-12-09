import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export type StoredDocument = { id: string; content: string; metadata: Record<string, string | boolean>; embedding: number[] };
type Snapshot = { embeddingSignature: string; documents: StoredDocument[] };
export async function saveLocalKnowledge(path: string, embeddingSignature: string, documents: StoredDocument[]) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${crypto.randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify({ embeddingSignature, documents }), { encoding: "utf8", mode: 0o600 });
  await rename(temp, path);
}
export async function searchLocalKnowledge(path: string, embeddingSignature: string, query: number[], count: number) {
  let snapshot: Snapshot;
  try { snapshot = JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
  if (snapshot.embeddingSignature !== embeddingSignature) throw new Error("嵌入配置已改变，请重新导入样例资料。");
  const magnitude = (v: number[]) => Math.sqrt(v.reduce((sum, x) => sum + x * x, 0));
  const queryNorm = magnitude(query);
  return snapshot.documents.map((doc) => {
    if (doc.embedding.length !== query.length || !query.every(Number.isFinite) || !doc.embedding.every(Number.isFinite)) throw new Error("Invalid embedding dimension or values");
    const denominator = queryNorm * magnitude(doc.embedding);
    const similarity = denominator ? query.reduce((sum, x, i) => sum + x * doc.embedding[i], 0) / denominator : 0;
    return { id: doc.id, content: doc.content, metadata: doc.metadata, similarity };
  }).sort((a, b) => b.similarity - a.similarity).slice(0, Math.max(0, Math.min(count, 6)));
}
