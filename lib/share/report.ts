import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { ExamWithSubjects } from "@/lib/analytics/series";
import { normalizeExam, normalizeSubject } from "@/lib/data/types";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hashShareToken, isShareToken } from "./token";

export type SharedReportData = {
  firstName: string;
  yksDate: string | null;
  examYear: number | null;
  expiresAt: string;
  exams: ExamWithSubjects[];
  focus: { topic: string | null; subject_code: string; reason: string }[];
};

type Raw = {
  first_name: string | null;
  yks_date: string | null;
  exam_year: number | null;
  expires_at: string;
  exams: (Record<string, unknown> & { subjects: Record<string, unknown>[] })[];
  focus: SharedReportData["focus"];
};

/**
 * Oturumsuz okuma: çerez kullanılmaz, yalnızca get_shared_report fonksiyonu çağrılır
 * (geçerli bağlantı için seçilmiş alanları döndürür). Geçersizse null.
 */
export async function loadSharedReport(token: string): Promise<SharedReportData | null> {
  if (!isShareToken(token)) return null;
  const { url, key } = getSupabaseEnv();
  const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.rpc("get_shared_report", { p_token_hash: hashShareToken(token) });
  if (error) throw new Error("Paylaşılan rapor okunamadı.");
  if (!data) return null;
  const raw = data as Raw;
  return {
    firstName: (raw.first_name ?? "").trim(),
    yksDate: raw.yks_date,
    examYear: raw.exam_year,
    expiresAt: raw.expires_at,
    exams: raw.exams.map(({ subjects, ...e }) => ({
      ...(normalizeExam(e) as unknown as ExamWithSubjects),
      subjects: subjects.map((s) => normalizeSubject(s) as unknown as ExamWithSubjects["subjects"][number]),
    })),
    focus: raw.focus,
  };
}
