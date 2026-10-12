import { NextResponse, type NextRequest } from "next/server";
import { parseFilters } from "@/lib/analytics/filters";
import { applyFilters, subjectStats } from "@/lib/analytics/series";
import { getApiContext, unauthorized } from "@/lib/auth/api";
import { loadExamsWithSubjects } from "@/lib/data/exams";

export async function GET(request: NextRequest) {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const type = filters.type ?? "TYT";
  const exams = applyFilters(await loadExamsWithSubjects(ctx.supabase, ctx.profileId), { ...filters, type });
  return NextResponse.json({ type, subjects: subjectStats(exams, type) });
}
