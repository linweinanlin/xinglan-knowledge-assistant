import { NextResponse } from "next/server";
import { InputError } from "./evidence-rag";
import { ConfigurationError } from "./knowledge-runtime";

/** These endpoints are a local portfolio app, not a public authenticated service. */
export function localRequestError(req: Request): NextResponse | null {
  const url = new URL(req.url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return NextResponse.json({ error: "仅允许本机访问。" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return NextResponse.json({ error: "不允许跨站请求。" }, { status: 403 });
  return null;
}
export async function readKnowledgeJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new InputError("Expected application/json");
  const reader = req.body?.getReader();
  if (!reader) throw new InputError("Missing JSON body");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 160000) { await reader.cancel(); throw new InputError("Request body too large"); }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("Invalid JSON body");
  }
}
export function knowledgeError(error: unknown): NextResponse {
  if (error instanceof InputError) return NextResponse.json({ error: error.message }, { status: 400 });
  if (error instanceof ConfigurationError) return NextResponse.json({ error: error.message }, { status: 503 });
  // Never return provider messages, tokens, upstream URLs or database internals.
  return NextResponse.json({ error: "服务暂时不可用，请检查模型服务、网络和 Supabase 表配置后重试。" }, { status: 502 });
}
