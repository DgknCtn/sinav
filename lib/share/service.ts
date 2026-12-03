import "server-only";
import type { ApiContext } from "@/lib/auth/api";
import { getSiteUrl } from "@/lib/supabase/env";
import { hashShareToken, newShareToken, type ShareDays } from "./token";

type Ctx = Pick<ApiContext, "supabase" | "profileId">;

export type ShareRow = {
  id: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  view_count: number;
  last_viewed_at: string | null;
};

/** Yeni bağlantı oluşturur. Tam adres yalnızca bu yanıtta görünür; sonradan geri getirilemez. */
export async function createShare(ctx: Ctx, days: ShareDays, now = new Date()) {
  const token = newShareToken();
  const { error } = await ctx.supabase.from("report_shares").insert({
    student_profile_id: ctx.profileId,
    token_hash: hashShareToken(token),
    expires_at: new Date(now.getTime() + days * 86_400_000).toISOString(),
  });
  if (error) throw new Error("Paylaşım bağlantısı oluşturulamadı.");
  return { url: `${getSiteUrl()}/r/${token}` };
}

export async function listShares(ctx: Ctx): Promise<ShareRow[]> {
  const { data, error } = await ctx.supabase
    .from("report_shares")
    .select("id, created_at, expires_at, revoked_at, view_count, last_viewed_at")
    .eq("student_profile_id", ctx.profileId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("Paylaşım bağlantıları okunamadı.");
  return (data ?? []) as ShareRow[];
}

export async function revokeShare(ctx: Ctx, id: string) {
  const { error } = await ctx.supabase
    .from("report_shares")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("student_profile_id", ctx.profileId)
    .is("revoked_at", null);
  if (error) throw new Error("Bağlantı iptal edilemedi.");
}

export function isActive(s: ShareRow, now = new Date()) {
  return !s.revoked_at && new Date(s.expires_at) > now;
}
