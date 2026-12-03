import "server-only";
import { z } from "zod";
import type { ApiContext } from "@/lib/auth/api";
import type { StudyLog } from "@/lib/analytics/study-log";
import { SUBJECT_BY_CODE } from "@/lib/domain/subjects";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

const optionalInt = (max: number, label: string) =>
  z
    .string()
    .optional()
    .transform((v) => (v == null || v.trim() === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= max), { message: `${label} 0–${max} arasında bir tam sayı olmalı.` });

export const studyLogSchema = z
  .object({
    log_date: z.iso.date({ error: "Geçerli bir tarih girin." }),
    subject_code: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || SUBJECT_BY_CODE.has(v), { message: "Geçerli bir ders seçin." }),
    minutes: z.coerce.number({ error: "Süreyi dakika olarak girin." }).int("Süre tam sayı olmalı.").min(1, "Süre en az 1 dakika.").max(720, "Süre en fazla 720 dakika."),
    questions: optionalInt(2000, "Soru sayısı"),
    correct: optionalInt(2000, "Doğru sayısı"),
    note: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .refine((d) => d.correct == null || (d.questions != null && d.correct <= d.questions), {
    message: "Doğru sayısı çözülen soru sayısından fazla olamaz.",
    path: ["correct"],
  });

export async function listStudyLogs(ctx: Ctx, fromDate: string): Promise<StudyLog[]> {
  const { data, error } = await ctx.supabase
    .from("study_logs")
    .select("id, log_date, subject_code, minutes, questions, correct, note")
    .eq("student_profile_id", ctx.profileId)
    .gte("log_date", fromDate)
    .order("log_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error("Çalışma günlüğü okunamadı.");
  return (data ?? []) as StudyLog[];
}

export async function addStudyLog(ctx: Ctx, raw: unknown, today: string) {
  const parsed = studyLogSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Geçersiz kayıt." };
  if (parsed.data.log_date > today) return { ok: false as const, message: "İleri tarihli çalışma eklenemez." };
  const { error } = await ctx.supabase.from("study_logs").insert({ ...parsed.data, student_profile_id: ctx.profileId });
  if (error) return { ok: false as const, message: "Kayıt eklenemedi." };
  return { ok: true as const };
}

export async function deleteStudyLog(ctx: Ctx, id: string) {
  await ctx.supabase.from("study_logs").delete().eq("id", id).eq("student_profile_id", ctx.profileId);
}
