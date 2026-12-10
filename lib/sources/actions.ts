"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { SinavzaSource } from "./sinavza";
import { syncProfileNow } from "./sync";
import { SourceAuthError } from "./types";

const connectSchema = z.object({
  tenancy: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Kurum kodu yalnızca harf, rakam ve tire içerebilir."),
  username: z.string().trim().min(3, "Kullanıcı adını girin.").max(100),
  password: z.string().min(4, "Parolayı girin.").max(200),
});

/**
 * Bilgileri bir kez portalda doğrular (tek giriş denemesi), sonra Vault'a kaydeder.
 * Parola hiçbir yerde loglanmaz ve istemciye geri gönderilmez.
 */
export async function connectSourceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = connectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, profile } = await requireProfile();
  const { tenancy, username, password } = parsed.data;

  try {
    await new SinavzaSource(tenancy, { username, password }).login();
  } catch (e) {
    if (e instanceof SourceAuthError) return { error: e.message };
    return { error: "Kurum portalına şu anda ulaşılamıyor. Biraz sonra tekrar deneyin." };
  }

  const { error } = await supabase.rpc("save_source_credentials", {
    p_provider: "sinavza",
    p_tenancy: tenancy,
    p_username: username,
    p_password: password,
  });
  if (error) {
    logError("source_connect_failed", { code: error.code });
    return { error: "Bağlantı kaydedilemedi. Lütfen tekrar deneyin." };
  }
  if (hasAdminKey()) {
    const profileId = profile.id;
    after(() => syncProfileNow(createAdminClient(), profileId).catch((e) => logError("source_first_sync_failed", e)));
  }
  revalidatePath("/settings");
  return {
    message: hasAdminKey()
      ? "Bağlandı. İlk kontrol başladı; yeni sonuçlar birkaç dakika içinde 'Onay bekleyenler' listesine düşer."
      : "Bağlandı. Otomatik kontrol, sunucu kurulumu tamamlanınca başlar.",
  };
}

export async function syncNowAction(): Promise<FormState> {
  const { profile } = await requireProfile();
  if (!hasAdminKey()) return { error: "Otomatik çekme için sunucu kurulumu henüz tamamlanmadı." };
  const r = await syncProfileNow(createAdminClient(), profile.id);
  revalidatePath("/", "layout");
  if (!r.ok) return { error: r.message };
  if (r.imported === 0 && r.failed === 0) {
    return { message: r.waiting ? `Yeni sonuç yok; ${r.waiting} sınavın karnesi henüz hazır değil, sonraki kontrolde tekrar bakılacak.` : "Yeni sonuç yok." };
  }
  const parts = [];
  if (r.imported) parts.push(`${r.imported} yeni sonuç onay bekliyor`);
  if (r.failed) parts.push(`${r.failed} karne içe aktarılamadı`);
  if (r.backlog) parts.push(`${r.backlog} tanesi bir sonraki kontrolde alınacak`);
  if (r.waiting) parts.push(`${r.waiting} sınavın karnesi henüz hazır değil`);
  return { message: `${parts.join(", ")}.` };
}

export async function disconnectSourceAction(connectionId: string) {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("delete_source_connection", { p_connection_id: z.uuid().parse(connectionId) });
  if (error) logError("source_disconnect_failed", { code: error.code });
  revalidatePath("/settings");
}
