import { expect, test } from "@playwright/test";

test.describe("güvenlik (oturumsuz)", () => {
  test("korumalı sayfa girişe yönlendirir", async ({ page }) => {
    await page.goto("/exams");
    await expect(page).toHaveURL(/\/login\?next=%2Fexams/);
  });

  test("API oturumsuz 401 döner", async ({ request }) => {
    for (const path of ["/api/exams", "/api/analytics/overview", "/api/goals", "/api/export", "/api/reports", "/api/documents/00000000-0000-0000-0000-000000000000/download"]) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(401);
    }
  });

  test("yanlış parola açık mesajla reddedilir; giriş tarayıcıdan yapılır", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    const authCall = page.waitForRequest((r) => r.url().includes("/auth/v1/token"));
    await page.getByLabel("E-posta").fill("yok-boyle-biri@example.com");
    await page.getByLabel("Parola", { exact: true }).fill("yanlis-parola-12345");
    await page.getByRole("button", { name: "Giriş yap" }).click();
    // Supabase'in IP başına sınırı kullanıcının kendi IP'sine uygulansın diye istek tarayıcıdan gider
    expect((await authCall).url()).toContain(".supabase.co/auth/v1/token");
    await expect(page.getByText("E-posta veya parola hatalı.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("güvenlik başlıkları", async ({ request }) => {
    const res = await request.get("/login");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
  });
});
