import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";
import { subjectTargetSchema } from "./schema";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type SubjectTargetRow = { id: string; subject_code: string; target_net: number; due_date: string | null };

export async function listSubjectTargets(ctx: Ctx): Promise<SubjectTargetRow[]> {
  const { data, error } = await ctx.supabase
    .from("subject_targets")
    .select("id, subject_code, target_net, due_date")
    .eq("student_profile_id", ctx.profileId);
  if (error) throw new Error("Ders hedefleri okunamadı.");
  return (data ?? [])
    .map((r) => ({ ...r, target_net: Number(r.target_net) }))
    .sort((a, b) => (SUBJECT_BY_CODE.get(a.subject_code)?.sort ?? 0) - (SUBJECT_BY_CODE.get(b.subject_code)?.sort ?? 0));
}

type Result = { ok: true } | { ok: false; message: string };

/** Ders başına tek hedef: aynı ders için yeniden kaydetmek hedefi günceller. */
export async function saveSubjectTarget(ctx: Ctx, raw: unknown): Promise<Result> {
  const parsed = subjectTargetSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Geçersiz hedef." };
  const def = SUBJECT_BY_CODE.get(parsed.data.subject_code)!;
  if (parsed.data.target_net > def.questionCount) {
    return { ok: false, message: `${def.name} için hedef en fazla ${def.questionCount} net olabilir.` };
  }
  const { error } = await ctx.supabase
    .from("subject_targets")
    .upsert({ ...parsed.data, student_profile_id: ctx.profileId }, { onConflict: "student_profile_id,subject_code" });
  if (error) return { ok: false, message: "Hedef kaydedilemedi." };
  return { ok: true };
}

export async function deleteSubjectTarget(ctx: Ctx, id: string) {
  const { data } = await ctx.supabase.from("subject_targets").delete().eq("id", id).eq("student_profile_id", ctx.profileId).select("id");
  return (data ?? []).length > 0;
}
