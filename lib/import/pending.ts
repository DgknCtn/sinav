import "server-only";
import type { ApiContext } from "@/lib/auth/api";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type PendingImport = {
  id: string;
  created_at: string;
  exam_name: string | null;
  exam_type: string | null;
  exam_date: string | null;
  /** Kurum portalından otomatik çekildi */
  automatic: boolean;
};

/** Onay bekleyen içe aktarmalar (en yeni sınav önce). */
export async function listPendingImports(ctx: Ctx): Promise<PendingImport[]> {
  const { data: jobs, error } = await ctx.supabase
    .from("import_jobs")
    .select("id, created_at, exam:extracted_data->draft->exam")
    .eq("student_profile_id", ctx.profileId)
    .eq("status", "awaiting_confirmation")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error("Onay bekleyen sonuçlar okunamadı.");
  const list = (jobs ?? []) as { id: string; created_at: string; exam: { exam_name?: string; exam_type?: string; exam_date?: string } | null }[];
  if (!list.length) return [];
  const { data: auto } = await ctx.supabase
    .from("source_items")
    .select("import_job_id")
    .in("import_job_id", list.map((j) => j.id));
  const automatic = new Set((auto ?? []).map((a) => a.import_job_id as string));
  return list
    .map((j) => ({
      id: j.id,
      created_at: j.created_at,
      exam_name: j.exam?.exam_name ?? null,
      exam_type: j.exam?.exam_type ?? null,
      exam_date: j.exam?.exam_date ?? null,
      automatic: automatic.has(j.id),
    }))
    .sort((a, b) => (b.exam_date ?? "").localeCompare(a.exam_date ?? ""));
}
