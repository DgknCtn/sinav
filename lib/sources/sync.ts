import "server-only";
import { createImportFromPdf } from "@/lib/import/service";
import { enqueue, drain } from "@/lib/notify/outbox";
import { importReadyPayload, syncFailedPayload } from "@/lib/notify/events";
import { istanbulTime } from "@/lib/notify/quiet";
import { todayInIstanbul } from "@/lib/parser/validate";
import type { createAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { isSyncDue, planSync, reportWaitExpired, type KnownExam } from "./plan";
import { SinavzaSource } from "./sinavza";
import { ReportNotReadyError, SourceAuthError, type ExamSource } from "./types";

type Admin = ReturnType<typeof createAdminClient>;

export type Connection = {
  id: string;
  student_profile_id: string;
  provider: string;
  tenancy: string;
  status: string;
  last_run_at: string | null;
  last_found: number | null;
  has_backlog: boolean;
};

export type SyncResult =
  | { ok: true; imported: number; existing: number; backlog: number; failed: number; waiting: number }
  | { ok: false; reason: "auth" | "error"; message: string };

const CONNECTION_COLS = "id, student_profile_id, provider, tenancy, status, last_run_at, last_found, has_backlog";

async function sourceFor(admin: Admin, c: Connection, make?: (c: Connection, creds: { username: string; password: string }) => ExamSource) {
  const { data, error } = await admin.rpc("get_source_credentials", { p_connection_id: c.id });
  if (error || !data?.username || !data?.password) throw new Error("Kimlik bilgisi okunamadı.");
  const creds = { username: String(data.username), password: String(data.password) };
  return make ? make(c, creds) : new SinavzaSource(c.tenancy, creds);
}

/**
 * Tek bağlantı için senkron: giriş → sınav listesi → yeni karneleri "onay bekliyor"
 * kuyruğuna alma. Hiçbir sonuç kendiliğinden kaydedilmez. Kimlik reddedilirse bağlantı
 * durdurulur ve sahibine bildirilir (tekrar denenmez; hesap kilitlenmesin).
 */
export async function syncConnection(
  admin: Admin,
  c: Connection,
  opts: { now?: Date; makeSource?: (c: Connection, creds: { username: string; password: string }) => ExamSource } = {},
): Promise<SyncResult> {
  const now = opts.now ?? new Date();
  const today = todayInIstanbul(now);
  const finish = (patch: Record<string, unknown>) =>
    admin.from("source_connections").update({ last_run_at: now.toISOString(), ...patch }).eq("id", c.id);

  const { data: profile } = await admin.from("student_profiles").select("owner_user_id").eq("id", c.student_profile_id).single();
  if (!profile) return { ok: false, reason: "error", message: "Profil bulunamadı." };

  let source: ExamSource;
  let exams;
  try {
    source = await sourceFor(admin, c, opts.makeSource);
    await source.login();
    exams = await source.listExams();
  } catch (e) {
    const auth = e instanceof SourceAuthError;
    const message = e instanceof Error ? e.message : "Bilinmeyen hata.";
    await finish({ status: auth ? "auth_failed" : "error", last_error: message.slice(0, 300), last_found: 0, has_backlog: false });
    if (auth) {
      await enqueue(admin, c.student_profile_id, [{ event: "sync_failed", key: `sync-auth-${c.id}-${today}`, payload: syncFailedPayload() }]).catch(
        (err) => logError("source_sync_notify_failed", err),
      );
    } else {
      logError("source_sync_failed", e, { provider: c.provider });
    }
    return { ok: false, reason: auth ? "auth" : "error", message };
  }

  const [{ data: seenRows }, { data: examRows }, { data: pendingRows }] = await Promise.all([
    admin.from("source_items").select("external_id").eq("connection_id", c.id),
    // Geçmiş tablosundan gelen özet kayıtlar "var" sayılmaz: tam karnesi gelince inceleme ekranında tamamlanır
    admin
      .from("exams")
      .select("exam_date, exam_type, exam_name")
      .eq("student_profile_id", c.student_profile_id)
      .neq("source_kind", "history_table"),
    admin.from("import_jobs").select("extracted_data").eq("student_profile_id", c.student_profile_id).eq("status", "awaiting_confirmation"),
  ]);
  // Onay bekleyen (elle yüklenmiş) içe aktarmalar da "zaten var" sayılır
  const pending: KnownExam[] = (pendingRows ?? []).flatMap((r) => {
    const ex = (r.extracted_data as { draft?: { exam?: { exam_date?: string; exam_type?: string; exam_name?: string } } } | null)?.draft?.exam;
    return ex?.exam_date && ex.exam_type && ex.exam_name ? [{ exam_date: ex.exam_date, exam_type: ex.exam_type, exam_name: ex.exam_name }] : [];
  });
  const plan = planSync(exams, new Set((seenRows ?? []).map((r) => r.external_id as string)), [...((examRows ?? []) as KnownExam[]), ...pending], today);

  const items: Record<string, unknown>[] = [
    ...plan.existing.map((e) => ({ connection_id: c.id, external_id: e.externalId, exam_date: e.date, exam_type: e.type, status: "existing" })),
    ...plan.noReport.map((e) => ({ connection_id: c.id, external_id: e.externalId, exam_date: e.date, exam_type: e.type, status: "no_report" })),
  ];
  const importIds: string[] = [];
  let failed = 0;
  let waiting = 0;
  const ctx = { supabase: admin, userId: profile.owner_user_id as string, profileId: c.student_profile_id };
  for (const e of plan.importNow) {
    try {
      const bytes = await source.fetchReport(e);
      const file = new File([new Uint8Array(bytes)], `${e.type}-${e.date}.pdf`, { type: "application/pdf" });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- yönetici istemcisi aynı arayüzü taşır
      const r = await createImportFromPdf(ctx as any, file, { totalNet: e.totalNet, sourceLabel: "Kurum portalındaki" });
      if (!r.ok) throw new Error(r.message);
      importIds.push(r.importId);
      items.push({ connection_id: c.id, external_id: e.externalId, exam_date: e.date, exam_type: e.type, status: "imported", import_job_id: r.importId });
    } catch (err) {
      if (err instanceof ReportNotReadyError) {
        // Sonuç henüz açıklanmamış: kayıt bırakılmaz, sonraki kontrolde yeniden sorulur
        if (reportWaitExpired(e.date, today)) {
          items.push({ connection_id: c.id, external_id: e.externalId, exam_date: e.date, exam_type: e.type, status: "no_report" });
        } else {
          waiting++;
        }
        continue;
      }
      failed++;
      logError("source_import_failed", err, { provider: c.provider });
      items.push({
        connection_id: c.id,
        external_id: e.externalId,
        exam_date: e.date,
        exam_type: e.type,
        status: "failed",
        note: (err instanceof Error ? err.message : "İçe aktarılamadı.").slice(0, 300),
      });
    }
  }
  if (items.length) {
    const { error } = await admin.from("source_items").upsert(items, { onConflict: "connection_id,external_id", ignoreDuplicates: true });
    if (error) logError("source_items_write_failed", error);
  }

  await finish({
    status: "active",
    last_success_at: now.toISOString(),
    last_error: failed ? `${failed} karne içe aktarılamadı.` : null,
    last_found: importIds.length,
    has_backlog: plan.backlog > 0,
  });

  if (importIds.length) {
    await enqueue(admin, c.student_profile_id, [
      { event: "import_ready", key: `import-ready-${importIds[0]}`, payload: importReadyPayload(importIds) },
    ]).catch((err) => logError("source_sync_notify_failed", err));
  }
  return { ok: true, imported: importIds.length, existing: plan.existing.length, backlog: plan.backlog, failed, waiting };
}

/** Saat başı tetikleyiciden: vadesi gelen tüm bağlantılar. Bildirimler ardından gönderilir. */
export async function runDueSyncs(admin: Admin, now = new Date()) {
  const { data } = await admin.from("source_connections").select(CONNECTION_COLS).neq("status", "auth_failed");
  const at = (d: Date) => ({ date: todayInIstanbul(d), hour: Number(istanbulTime(d).slice(0, 2)) });
  let ran = 0;
  for (const c of (data ?? []) as Connection[]) {
    if (!isSyncDue(c, at(now), c.last_run_at ? at(new Date(c.last_run_at)) : null)) continue;
    await syncConnection(admin, c, { now });
    ran++;
  }
  return ran;
}

/** Ayarlar'daki "Şimdi kontrol et": yalnızca bu profilin bağlantısı, ardından bildirimler. */
export async function syncProfileNow(admin: Admin, profileId: string) {
  const { data } = await admin.from("source_connections").select(CONNECTION_COLS).eq("student_profile_id", profileId).maybeSingle();
  if (!data) return { ok: false as const, reason: "error" as const, message: "Bağlantı bulunamadı." };
  const r = await syncConnection(admin, data as Connection);
  await drain(admin, { profileId }).catch((e) => logError("notify_drain_failed", e));
  return r;
}
