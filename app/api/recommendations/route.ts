import { NextResponse } from "next/server";
import { getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { listRecommendations } from "@/lib/topics/service";

export const GET = withErrorHandling("recommendations_get", async () => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  return NextResponse.json({ recommendations: await listRecommendations(ctx) });
});
