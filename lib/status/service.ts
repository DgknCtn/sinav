import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import { configChecks } from "./config";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

/** Saat başı çalışan tetikleyici bu kadar süre sessizse sorun var demektir. */
export const HEARTBEAT_STALE_MS = 2 * 60 * 60_000;

export type SystemStatus = Awaited<ReturnType<typeof loadSystemStatus>>;

/** Durum sayfasının verisi: yalnızca bu hesabın kayıtları (RLS) ve kişisel olmayan sayılar. */
export async function loadSystemStatus(ctx: Ctx, now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [beat, source, outbox, devices, pending, lastImport] = await Promise.all([
    ctx.supabase.from("system_heartbeats").select("last_at, ok, detail").eq("name", "cron-notify").maybeSingle(),
    ctx.supabase
      .from("source_connections")
      .select("id, tenancy, status, last_run_at, last_success_at, last_error, last_found, has_backlog, source_items(status, note, exam_date, exam_type)")
      .eq("student_profile_id", ctx.profileId)
      .maybeSingle(),
    ctx.supabase.from("notification_outbox").select("status, event, last_error, created_at").eq("student_profile_id", ctx.profileId).gte("created_at", weekAgo),
    ctx.supabase.from("push_subscriptions").select("id", { count: "exact", head: true }),
    ctx.supabase.from("import_jobs").select("id", { count: "exact", head: true }).eq("student_profile_id", ctx.profileId).eq("status", "awaiting_confirmation"),
    ctx.supabase
      .from("import_jobs")
      .select("created_at, parser_version, status")
      .eq("student_profile_id", ctx.profileId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const heartbeat = beat.data
    ? { ...beat.data, stale: now.getTime() - new Date(beat.data.last_at as string).getTime() > HEARTBEAT_STALE_MS }
    : null;

  const outboxRows = (outbox.data ?? []) as { status: string; event: string; last_error: string | null; created_at: string }[];
  const byStatus = (s: string) => outboxRows.filter((r) => r.status === s).length;

  type Item = { status: string; note: string | null; exam_date: string | null; exam_type: string | null };
  const items = ((source.data as { source_items?: Item[] } | null)?.source_items ?? []) as Item[];

  return {
    config: configChecks(process.env),
    heartbeat,
    source: source.data
      ? {
          ...(source.data as Record<string, unknown>),
          counts: {
            imported: items.filter((i) => i.status === "imported").length,
            existing: items.filter((i) => i.status === "existing").length,
            no_report: items.filter((i) => i.status === "no_report").length,
            failed: items.filter((i) => i.status === "failed").length,
          },
          failures: items.filter((i) => i.status === "failed").slice(0, 5),
        }
      : null,
    notifications: {
      devices: devices.count ?? 0,
      sent: byStatus("sent"),
      pending: byStatus("pending"),
      failed: byStatus("failed"),
      skipped: byStatus("skipped"),
      lastError: outboxRows.filter((r) => r.status === "failed").sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.last_error ?? null,
    },
    imports: { pending: pending.count ?? 0, last: lastImport.data as { created_at: string; parser_version: string | null; status: string } | null },
  };
}
