import { describe, expect, it } from "vitest";
import { configChecks } from "@/lib/status/config";

describe("kurulum kontrolleri", () => {
  it("eksik ve geçersiz değerleri işaretler, değerleri döndürmez", () => {
    const secret = "s".repeat(40);
    const checks = configChecks({ NEXT_PUBLIC_SITE_URL: "https://ornek.app", SUPABASE_SECRET_KEY: "sb_secret_abc", CRON_SECRET: "kisa", NEXT_PUBLIC_VAPID_PUBLIC_KEY: "x" });
    expect(Object.fromEntries(checks.map((c) => [c.key, c.ok]))).toEqual({ site_url: true, secret_key: true, cron_secret: false, vapid: false });
    expect(JSON.stringify(checks)).not.toMatch(/sb_secret_abc|ornek\.app|kisa/);
    expect(configChecks({ CRON_SECRET: secret }).find((c) => c.key === "cron_secret")?.ok).toBe(true);
  });
});
