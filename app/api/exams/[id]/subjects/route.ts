import { NextResponse, type NextRequest } from "next/server";
import { getApiContext, isUuid, notFound, unauthorized } from "@/lib/auth/api";
import { loadExamDetail } from "@/lib/data/exams";

export async function GET(_req: NextRequest, { params }: RouteContext<"/api/exams/[id]/subjects">) {
  const ctx = await getApiContext();
  if (!ctx) return unauthorized();
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const detail = await loadExamDetail(ctx.supabase, ctx.profileId, id);
  if (!detail) return notFound();
  return NextResponse.json({ subjects: detail.exam.subjects });
}
