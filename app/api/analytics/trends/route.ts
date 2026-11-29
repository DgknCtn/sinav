import { NextResponse, type NextRequest } from "next/server";
import { parseFilters } from "@/lib/analytics/filters";
import { applyFilters, trendSeries } from "@/lib/analytics/series";
import { getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { loadExamsWithSubjects } from "@/lib/data/exams";

export const GET = withErrorHandling("analytics_trends_get", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const exams = applyFilters(await loadExamsWithSubjects(ctx.supabase, ctx.profileId), filters);
  return NextResponse.json({ TYT: trendSeries(exams, "TYT"), AYT: trendSeries(exams, "AYT") });
});
