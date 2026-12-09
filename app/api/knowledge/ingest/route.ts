import { NextResponse } from "next/server";
import { ingestSamples } from "@/utils/knowledge-runtime";
import { localRequestError, knowledgeError } from "@/utils/knowledge-http";

export const runtime = "nodejs";
export async function POST(req: Request) {
  const denied = localRequestError(req);
  if (denied) return denied;
  try { return NextResponse.json(await ingestSamples()); }
  catch (error) { return knowledgeError(error); }
}
