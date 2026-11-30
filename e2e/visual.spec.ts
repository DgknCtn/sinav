import { expect, test } from "@playwright/test";

// Yazı tipleri işletim sistemine göre farklı çizildiğinden referans görüntüler macOS'te üretilir
test.skip(process.platform !== "darwin", "Görsel referanslar macOS'te üretildi");

for (const scheme of ["light", "dark"] as const) {
  test.describe(`görsel (${scheme})`, () => {
    test.use({ colorScheme: scheme });

    test("giriş ekranı", async ({ page }) => {
      await page.goto("/login", { waitUntil: "networkidle" });
      await expect(page).toHaveScreenshot(`giris-${scheme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
    });

    test("çevrimdışı ekranı", async ({ page }) => {
      await page.goto("/offline", { waitUntil: "networkidle" });
      await expect(page).toHaveScreenshot(`cevrimdisi-${scheme}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
    });
  });
}
