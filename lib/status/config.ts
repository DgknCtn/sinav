/**
 * Sunucu kurulumu kontrolleri: yalnızca değişkenin tanımlı ve biçiminin geçerli olup
 * olmadığına bakılır; değer hiçbir zaman döndürülmez ya da gösterilmez.
 */
export type ConfigCheck = { key: string; label: string; ok: boolean; needed: string };

type Env = Record<string, string | undefined>;
const has = (env: Env, k: string) => Boolean(env[k]?.trim());

export function configChecks(env: Env): ConfigCheck[] {
  return [
    {
      key: "site_url",
      label: "Site adresi (NEXT_PUBLIC_SITE_URL)",
      ok: /^https?:\/\//.test(env.NEXT_PUBLIC_SITE_URL?.trim() ?? ""),
      needed: "Şifre sıfırlama ve paylaşım bağlantıları",
    },
    {
      key: "secret_key",
      label: "Sunucu anahtarı (SUPABASE_SECRET_KEY)",
      ok: has(env, "SUPABASE_SECRET_KEY"),
      needed: "Otomatik çekme, bildirim kuyruğu, saat başı işler",
    },
    {
      key: "cron_secret",
      label: "Zamanlayıcı anahtarı (CRON_SECRET)",
      ok: (env.CRON_SECRET?.trim().length ?? 0) >= 32,
      needed: "Saat başı tetikleyicinin kimlik doğrulaması (en az 32 karakter)",
    },
    {
      key: "vapid",
      label: "Bildirim anahtarları (VAPID)",
      ok: has(env, "NEXT_PUBLIC_VAPID_PUBLIC_KEY") && has(env, "VAPID_PRIVATE_KEY"),
      needed: "Telefona bildirim",
    },
  ];
}
