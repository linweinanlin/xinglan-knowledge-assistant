import { NextResponse } from "next/server";
import { answerBaseline } from "@/utils/knowledge-baseline";
import { localRequestError, readKnowledgeJson, knowledgeError } from "@/utils/knowledge-http";

export const runtime = "nodejs";
export async function POST(req: Request) {
  const denied = localRequestError(req);
  if (denied) return denied;
  try { return NextResponse.json(await answerBaseline(await readKnowledgeJson(req)), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return knowledgeError(error); }
}
