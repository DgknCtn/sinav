import { defineConfig, devices } from "@playwright/test";

/**
 * Uçtan uca testler Supabase projesindeki ayrı test kullanıcısıyla çalışır (RLS ile gerçek
 * veriden yalıtılmış; testler yalnızca adı "e2e" ile başlayan hesabı kabul eder):
 *   E2E_EMAIL, E2E_PASSWORD  — test kullanıcısı (.env.local veya CI gizli değişkenleri)
 *   E2E_PDF                  — örnek Edesis PDF yolu (varsayılan: tests/fixtures/private/…)
 *   E2E_BASE_URL             — verilirse yerel sunucu başlatılmaz (ör. Vercel önizleme adresi)
 * Kimlik yoksa veri gerektiren testler atlanır. Tarayıcı: npx playwright install chromium
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  // Görsel referanslar: e2e/__screenshots__/<proje>/<dosya>
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 120_000 },
});
