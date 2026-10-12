import { defineConfig, devices } from "@playwright/test";

/**
 * Uçtan uca testler gerçek (test amaçlı) bir Supabase projesine ihtiyaç duyar:
 *   E2E_EMAIL, E2E_PASSWORD  — test kullanıcısı
 *   E2E_PDF                  — örnek Edesis PDF yolu (varsayılan: tests/fixtures/private/…)
 * Tanımlı değilse testler atlanır. Tarayıcı kurulumu: npx playwright install chromium
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000/login", reuseExistingServer: true, timeout: 120_000 },
});
