import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

/**
 * RLS'i atlayan yönetici istemcisi. Yalnızca oturum olmadan çalışan sunucu işleri
 * (zamanlanmış bildirimler, kuyruk durumu) için; asla istemciye gönderilmez.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secret) throw new Error("SUPABASE_SECRET_KEY tanımlı değil (yalnızca sunucu ortam değişkeni).");
  const { url } = getSupabaseEnv();
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function hasAdminKey() {
  return Boolean(process.env.SUPABASE_SECRET_KEY?.trim());
}
