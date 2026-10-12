import { NextResponse } from "next/server";
import { getApiContext, unauthorized } from "@/lib/auth/api";
import { listRecommendations } from "@/lib/topics/service";

export async function GET() {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  return NextResponse.json({ recommendations: await listRecommendations(ctx) });
}
