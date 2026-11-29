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

  test("güvenlik başlıkları", async ({ request }) => {
    const res = await request.get("/login");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
  });
});
