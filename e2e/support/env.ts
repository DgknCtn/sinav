import { existsSync } from "node:fs";

// Yerelde kimlik bilgileri .env.local'dan, CI'da ortam değişkenlerinden gelir
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export const E2E_EMAIL = process.env.E2E_EMAIL ?? "";
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "";
export const hasCredentials = Boolean(E2E_EMAIL && E2E_PASSWORD);

/**
 * Testler veri oluşturur ve siler. Gerçek hesapta yanlışlıkla çalışmasın diye yalnızca
 * adı "e2e" ile başlayan ayrı test kullanıcısı kabul edilir (RLS ile gerçek veriden yalıtılmış).
 */
export function assertTestAccount() {
  if (hasCredentials && !/^e2e[-_.]/i.test(E2E_EMAIL)) {
    throw new Error(`E2E_EMAIL (${E2E_EMAIL}) bir test hesabı değil; testler yalnızca e2e-… hesabında çalışır.`);
  }
}
