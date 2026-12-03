import "server-only";
import { normalizeExam, type ExamRow } from "@/lib/data/types";
import { addDays, weekStart } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { examSavedEvents, scheduledEvents, type Pending } from "./detect";
import { drain, enqueue, type DrainSummary } from "./outbox";
import { runDueSyncs } from "@/lib/sources/sync";
import { webPushConfigured } from "./webpush";

type Admin = ReturnType<typeof createAdminClient>;

/** Bildirim altyapısı bu ortamda kurulu mu (VAPID + sunucu anahtarı). */
export function notificationsReady() {
  return webPushConfigured() && hasAdminKey();
}

const LIGHT_COLS = "id, exam_type, exam_name, exam_date, created_at, total_net, rank_general";

async function loadLight(admin: Admin, profileId: string): Promise<ExamRow[]> {
  const { data, error } = await admin
    .from("exams")
    .select(LIGHT_COLS)
    .eq("student_profile_id", profileId)
    .eq("import_status", "verified");
  if (error) throw new Error(`exams read: ${error.message}`);
  return (data ?? []).map((r) => normalizeExam(r) as unknown as ExamRow);
}

/**
 * Sınav kaydından sonra (yanıt gönderildikten sonra, `after` içinde) çağrılır: olayları
 * kuyruğa yazar ve hemen göndermeyi dener. Hata kaydı etkilemez; kuyruk saat başı yeniden dener.
 */
export async function notifyExamSaved(profileId: string, examId: string) {
  if (!notificationsReady()) return;
  try {
    const admin = createAdminClient();
    await enqueue(admin, profileId, examSavedEvents(await loadLight(admin, profileId), examId));
    await drain(admin, { profileId });
  } catch (e) {
    logError("notify_exam_saved_failed", e);
  }
}

/** Ayarlar'daki "Deneme bildirimi gönder": sessiz saate ve olay tercihlerine takılmaz. */
export async function sendTestNotification(profileId: string): Promise<DrainSummary> {
  const admin = createAdminClient();
  const item: Pending = {
    event: "test",
    key: `test-${Date.now()}`,
    payload: { title: "Sınav Takip", body: "Bildirimler bu cihazda çalışıyor.", url: "/settings", tag: "test" },
  };
  await enqueue(admin, profileId, [item]);
  return drain(admin, { profileId });
}

/** Saat başı zamanlayıcı: haftalık özet/plan hatırlatmasını üretir, sonra tüm kuyruğu işler. */
export async function runScheduled(now = new Date()): Promise<DrainSummary & { scheduled: number; synced: number }> {
  const admin = createAdminClient();
  // Önce kurum portalından otomatik çekme (yeni sonuç bildirimleri aynı çalışmada gider)
  let synced = 0;
  try {
    synced = await runDueSyncs(admin, now);
  } catch (e) {
    logError("source_sync_run_failed", e);
  }
  const { data: subs, error } = await admin.from("push_subscriptions").select("owner_user_id");
  if (error) throw new Error(`subscriptions read: ${error.message}`);
  const owners = [...new Set((subs ?? []).map((s) => s.owner_user_id as string))];

  let scheduled = 0;
  if (owners.length) {
    const { data: profiles } = await admin.from("student_profiles").select("id").in("owner_user_id", owners);
    const week = weekStart(todayInIstanbul(now));
    for (const { id } of profiles ?? []) {
      try {
        const [exams, { data: tasks }, { data: study }] = await Promise.all([
          loadLight(admin, id),
          admin.from("study_tasks").select("status").eq("student_profile_id", id).eq("week_start", week),
          admin.from("study_logs").select("minutes").eq("student_profile_id", id).gte("log_date", week).lte("log_date", addDays(week, 6)),
        ]);
        const inWeek = exams.filter((e) => e.exam_date >= week && e.exam_date <= addDays(week, 6));
        const items = scheduledEvents(now, {
          exams: inWeek.sort((a, b) => a.exam_date.localeCompare(b.exam_date)),
          plan: { total: tasks?.length ?? 0, done: (tasks ?? []).filter((t) => t.status === "done").length },
          studyMinutes: (study ?? []).reduce((a, r) => a + (r.minutes as number), 0),
        });
        await enqueue(admin, id, items);
        scheduled += items.length;
      } catch (e) {
        logError("notify_schedule_failed", e);
      }
    }
  }
  return { ...(await drain(admin, { now })), scheduled, synced };
}
