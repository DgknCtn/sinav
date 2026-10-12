import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const PDF = process.env.E2E_PDF ?? "tests/fixtures/private/tyt-mikroorijinal-2026-10-09.pdf";

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-posta").fill(EMAIL!);
  await page.getByLabel("Parola", { exact: true }).fill(PASSWORD!);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  if (page.url().includes("/setup")) {
    await page.getByLabel("Öğrencinin görünen adı").fill("E2E Öğrenci");
    await page.getByRole("button", { name: "Profili oluştur" }).click();
    await page.waitForURL("/");
  }
}

test.describe("güvenlik (oturumsuz)", () => {
  test("korumalı sayfa girişe yönlendirir", async ({ page }) => {
    await page.goto("/exams");
    await expect(page).toHaveURL(/\/login\?next=%2Fexams/);
  });

  test("API oturumsuz 401 döner", async ({ request }) => {
    for (const path of ["/api/exams", "/api/analytics/overview", "/api/goals", "/api/export", "/api/documents/00000000-0000-0000-0000-000000000000/download"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(401);
    }
  });
});

test.describe("içe aktarma akışı", () => {
  test.skip(!EMAIL || !PASSWORD || !existsSync(PDF), "E2E_EMAIL/E2E_PASSWORD veya örnek PDF tanımlı değil");

  test("yükle → düzelt → kaydet → ayrıntı → mükerrer uyarısı", async ({ page }) => {
    await login(page);

    await page.goto("/import");
    await page.locator('input[type="file"]').setInputFiles(PDF);
    await page.getByRole("button", { name: "Yükle ve sonuçları çıkar" }).click();
    await page.waitForURL(/\/import\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { name: "Sonuçları doğrula" })).toBeVisible();
    await expect(page.getByText("Tüm tutarlılık kontrolleri geçti.")).toBeVisible();

    // Kullanıcı düzeltmesi: kitapçık alanını değiştir
    await page.getByLabel("Kitapçık").fill("A");
    // Daha önce kaydedildiyse mükerrer onayı gerekebilir
    const consent = page.getByText("Farklı bir sınav olduğunu doğruluyorum");
    if (await consent.isVisible()) await consent.click();

    await page.getByRole("button", { name: /Sınavı kaydet|Özet kaydı tamamla/ }).click();
    await page.waitForURL(/\/exams\/[0-9a-f-]+/);
    await expect(page.getByText("Sınav kaydedildi")).toBeVisible();
    await expect(page.getByText("İçe aktarma sırasında düzeltildi")).toBeVisible();

    // Dashboard en az 1 sınav gösterir
    await page.goto("/");
    await expect(page.getByText("Kayıtlı deneme")).toBeVisible();

    // Aynı PDF tekrar yüklenince mükerrer uyarısı
    await page.goto("/import");
    await page.locator('input[type="file"]').setInputFiles(PDF);
    await page.getByRole("button", { name: "Yükle ve sonuçları çıkar" }).click();
    await page.waitForURL(/\/import\/[0-9a-f-]+$/);
    await expect(page.getByText("Muhtemel mükerrer kayıt")).toBeVisible();
    await page.getByRole("button", { name: "İptal et" }).click();
    await page.waitForURL("/import");
  });

  test("geçersiz dosya açıklayıcı hatayla reddedilir", async ({ page }) => {
    await login(page);
    await page.goto("/import");
    await page.locator('input[type="file"]').setInputFiles({ name: "not.pdf", mimeType: "application/pdf", buffer: Buffer.from("bu bir pdf değil") });
    await page.getByRole("button", { name: "Yükle ve sonuçları çıkar" }).click();
    await expect(page.getByRole("alert")).toContainText("geçerli bir PDF değil");
  });
});
