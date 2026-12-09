import { ChatOpenAI } from "@langchain/openai";
import { parseKnowledgeInput } from "./evidence-rag";
import { configurationStatus, createKnowledgeDependencies } from "./knowledge-runtime";
import { resolveProviderCredentials } from "./knowledge-config";

/** Controlled baseline: upstream answer prompt and 50-character source preview,
 * adapted to the SAME local corpus/retriever/model. Not the untouched upstream endpoint. */
export async function answerBaseline(raw: unknown) {
  const started = performance.now();
  const { question, history } = parseKnowledgeInput(raw);
  const deps = createKnowledgeDependencies();
  const standaloneQuestion = history.length ? await deps.rewrite(question, history) : question;
  const sources = await deps.retrieve(standaloneQuestion);
  const credentials = resolveProviderCredentials(process.env);
  const model = new ChatOpenAI({
    apiKey: credentials.chatKey,
    model: configurationStatus().model, temperature: 0, maxTokens: 2000, timeout: 45000, maxRetries: 0,
    configuration: { baseURL: credentials.chatBaseURL },
  });
  const result = await model.invoke([
    ["human", `You are an energetic talking puppy named Dana, and must answer all questions like a happy, talking dog would. Use lots of puns!\nAnswer the question based only on the following context and chat history:\n<context>\n${sources.map((s) => s.text).join("\n\n")}\n</context>\n<chat_history>\n${history.map((h) => `${h.role === "user" ? "Human" : "Assistant"}: ${h.content}`).join("\n")}\n</chat_history>\nQuestion: ${standaloneQuestion}`],
  ]);
  return { id: crypto.randomUUID(), status: "baseline", answer: typeof result.content === "string" ? result.content : "", sources: sources.map((s) => ({ ...s, text: s.text.slice(0, 50) + "..." })), claims: [], standaloneQuestion, elapsedMs: Math.round(performance.now() - started), baselineNote: "受控基线：上游回答提示词和50字来源预览，使用与增强版相同的资料、检索和模型；不是未经修改的上游端点。" };
}
