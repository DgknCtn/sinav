import "server-only";
import { z } from "zod";
import type { ApiContext } from "@/lib/auth/api";
import { hashShareToken, newShareToken } from "@/lib/share/token";
import { getSiteUrl } from "@/lib/supabase/env";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type PlannedExam = {
  id: string;
  exam_date: string;
  exam_type: "TYT" | "AYT";
  name: string;
  start_time: string | null;
  note: string | null;
  exam_id: string | null;
  exams: { total_net: number | null } | null;
};

export const plannedSchema = z.object({
  exam_date: z.iso.date({ error: "Geçerli bir tarih girin." }),
  exam_type: z.enum(["TYT", "AYT"], { error: "TYT ya da AYT seçin." }),
  name: z.string().trim().min(1, "Deneme adını girin.").max(120),
  start_time: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), { message: "Saat SS:DD biçiminde olmalı." }),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? v : null)),
});

/** Son 30 gün ve sonrası (tarih artan). */
export async function listPlannedExams(ctx: Ctx, fromDate: string): Promise<PlannedExam[]> {
  const { data, error } = await ctx.supabase
    .from("planned_exams")
    .select("id, exam_date, exam_type, name, start_time, note, exam_id, exams(total_net)")
    .eq("student_profile_id", ctx.profileId)
    .gte("exam_date", fromDate)
    .order("exam_date")
    .order("start_time", { nullsFirst: true });
  if (error) throw new Error("Deneme takvimi okunamadı.");
  return (data ?? []) as unknown as PlannedExam[];
}

export async function addPlannedExam(ctx: Ctx, raw: unknown) {
  const parsed = plannedSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Geçersiz deneme." };
  const { error } = await ctx.supabase.from("planned_exams").insert({ ...parsed.data, student_profile_id: ctx.profileId });
  if (error) return { ok: false as const, message: "Deneme eklenemedi." };
  return { ok: true as const };
}

export async function deletePlannedExam(ctx: Ctx, id: string) {
  await ctx.supabase.from("planned_exams").delete().eq("id", id).eq("student_profile_id", ctx.profileId);
}

/**
 * Sonuç kaydedilince aynı gün ve türdeki planlı deneme sonuca bağlanır ("girildi").
 * Takvime eklenmemiş deneme için bir şey yapılmaz.
 */
export async function linkPlannedExam(ctx: Ctx, exam: { id: string; exam_date: string; exam_type: string }) {
  await ctx.supabase
    .from("planned_exams")
    .update({ exam_id: exam.id })
    .eq("student_profile_id", ctx.profileId)
    .eq("exam_date", exam.exam_date)
    .eq("exam_type", exam.exam_type)
    .is("exam_id", null);
}

// ---------------------------------------------------------------------------
// Telefon takvimi aboneliği
// ---------------------------------------------------------------------------
export type CalendarFeed = { id: string; label: string | null; created_at: string; last_fetched_at: string | null };

/** Yeni abonelik: tam adres yalnızca bu yanıtta görünür (anahtar yalnızca özetiyle saklanır). */
export async function createCalendarFeed(ctx: Ctx, label: string | null) {
  const token = newShareToken();
  const { error } = await ctx.supabase
    .from("calendar_feeds")
    .insert({ student_profile_id: ctx.profileId, token_hash: hashShareToken(token), label });
  if (error) throw new Error("Takvim bağlantısı oluşturulamadı.");
  return calendarUrls(token);
}

export function calendarUrls(token: string) {
  const https = `${getSiteUrl()}/api/calendar/${token}.ics`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return { https, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}

export async function listCalendarFeeds(ctx: Ctx): Promise<CalendarFeed[]> {
  const { data } = await ctx.supabase
    .from("calendar_feeds")
    .select("id, label, created_at, last_fetched_at")
    .eq("student_profile_id", ctx.profileId)
    .is("revoked_at", null)
    .order("created_at");
  return (data ?? []) as CalendarFeed[];
}

export async function revokeCalendarFeed(ctx: Ctx, id: string) {
  await ctx.supabase.from("calendar_feeds").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("student_profile_id", ctx.profileId);
}
