import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, unauthorized, withErrorHandling } from "@/lib/auth/api";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import type { GoalRow } from "@/lib/data/types";
import { resolveYksDate, weekStart, addDays } from "@/lib/domain/yks-calendar";
import { listGoals } from "@/lib/goals/service";
import { todayInIstanbul } from "@/lib/parser/validate";
import { weeklyCompletion } from "@/lib/plan/service";
import { buildReport } from "@/lib/report/data";
import { ParentReport } from "@/lib/report/document";
import { listSubjectTargets } from "@/lib/targets/service";
import { track } from "@/lib/telemetry";
import { listRecommendations } from "@/lib/topics/service";

const PERIODS = new Set([30, 90, 365]);

// PDF ayrıştırma/üretimi varsayılan sunucusuz süre sınırını aşabilir
export const maxDuration = 30;

/** GET /api/reports?days=30|90|365 — veli için PDF gelişim raporu (indirilir). */
export const GET = withErrorHandling("reports_get", async (request: NextRequest) => {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const requested = Number(request.nextUrl.searchParams.get("days") ?? 30);
  const periodDays = PERIODS.has(requested) ? requested : 30;

  const { data: profile } = await ctx.supabase
    .from("student_profiles")
    .select("display_name, exam_year, yks_date")
    .eq("id", ctx.profileId)
    .single();
  const today = todayInIstanbul();
  const [exams, recs, goals, targets, planWeeks] = await Promise.all([
    loadExamsWithSubjects(ctx.supabase, ctx.profileId),
    listRecommendations(ctx),
    listGoals(ctx) as Promise<GoalRow[]>,
    listSubjectTargets(ctx),
    weeklyCompletion(ctx, addDays(weekStart(today), -21)),
  ]);

  const model = buildReport({
    studentName: profile?.display_name ?? "Öğrenci",
    today,
    yks: resolveYksDate(profile ?? {}, today),
    periodDays,
    exams,
    recommendations: recs.map((r) => ({ topic: r.topics?.name ?? "Konu", subject_code: r.subject_code, reason: r.reason, status: r.status })),
    goals,
    targets,
    planWeeks,
  });
  const pdf = await renderToBuffer(<ParentReport m={model} />);
  track("report_downloaded", { days: periodDays });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="gelisim-raporu-${today}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
