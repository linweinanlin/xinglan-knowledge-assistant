import { NextResponse } from "next/server";
import { answerKnowledge } from "@/utils/knowledge-runtime";
import { parseKnowledgeInput } from "@/utils/evidence-rag";
import { localRequestError, readKnowledgeJson, knowledgeError } from "@/utils/knowledge-http";

export const runtime = "nodejs";
export async function POST(req: Request) {
  const denied = localRequestError(req);
  if (denied) return denied;
  try {
    const input = parseKnowledgeInput(await readKnowledgeJson(req));
    return NextResponse.json(await answerKnowledge(input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return knowledgeError(error); }
}
