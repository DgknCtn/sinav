import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ensureProfile, login, resetData } from "./support/app";
import { assertTestAccount, hasCredentials } from "./support/env";

const PDF = process.env.E2E_PDF ?? "tests/fixtures/private/tyt-mikroorijinal-2026-10-09.pdf";

test.describe.configure({ mode: "serial" });
test.skip(!hasCredentials || !existsSync(PDF), "Test hesabı veya örnek PDF yok");

test("PDF yükle → düzelt → kaydet → mükerrer uyarısı", async ({ page, isMobile }) => {
  assertTestAccount();
  await login(page);
  await resetData(page);
  await ensureProfile(page);

  await page.goto("/import", { waitUntil: "networkidle" }); // dosya seçimi hidrasyondan sonra işlenir
  await page.locator('input[type="file"]').setInputFiles(PDF);
  // Seçilen dosya kendiliğinden yüklenir
  await page.waitForURL(/\/import\/[0-9a-f-]+$/);
  await expect(page.getByText("Tüm tutarlılık kontrolleri geçti.")).toBeVisible();
  await page.getByLabel("Kitapçık").fill("A");
  if (isMobile) await page.getByRole("button", { name: /^3\. Kontrol/ }).click();
  await page.getByRole("button", { name: "Sınavı kaydet" }).click();
  await page.waitForURL(/\/exams\/[0-9a-f-]+/);
  await expect(page.getByText("İçe aktarma sırasında düzeltildi")).toBeVisible();

  // Veri sıfırlanarak başlandığı için ikinci yükleme her zaman mükerrer uyarısı verir
  await page.goto("/import", { waitUntil: "networkidle" }); // dosya seçimi hidrasyondan sonra işlenir
  await page.locator('input[type="file"]').setInputFiles(PDF);
  // Seçilen dosya kendiliğinden yüklenir
  await page.waitForURL(/\/import\/[0-9a-f-]+$/);
  await expect(page.getByText("Muhtemel mükerrer kayıt")).toBeVisible();
  await page.getByRole("button", { name: "İptal et" }).click();
  await page.waitForURL(/\/import$/);
  await resetData(page);
});
