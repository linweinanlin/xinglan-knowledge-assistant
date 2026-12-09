import { NextResponse } from "next/server";
import { configurationStatus } from "@/utils/knowledge-runtime";
import { localRequestError } from "@/utils/knowledge-http";

export const runtime = "nodejs";
export async function GET(req: Request) {
  return localRequestError(req) || NextResponse.json(configurationStatus(), { headers: { "Cache-Control": "no-store" } });
}
