import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import { POST } from "@/app/share-target/route";

vi.mock("server-only", () => ({}));

describe("PWA", () => {
  it("manifest paylaşım hedefini ve ikonları tanımlar", () => {
    const m = manifest();
    expect(m.share_target).toMatchObject({ action: "/share-target", method: "POST", enctype: "multipart/form-data" });
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
    expect(m.lang).toBe("tr");
  });

  it("service worker yoksa paylaşım yükleme sayfasına güvenli biçimde yönlenir", async () => {
    const { NextRequest } = await import("next/server");
    const res = POST(new NextRequest("https://ornek.test/share-target", { method: "POST" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://ornek.test/import?paylasim=hata");
  });

  it("service worker API isteklerini önbelleğe almaz, paylaşımı ve çevrimdışını karşılar", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).not.toMatch(/\/api\//);
    expect(sw).toContain('url.pathname === "/share-target"');
    expect(sw).toContain("OFFLINE_URL");
    expect(sw).toContain('"clear-pages"');
  });
});

describe("bildirimler", () => {
  it("service worker bildirimi gösterir ve yalnızca uygulama içi adrese gider", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain('addEventListener("push"');
    expect(sw).toContain('addEventListener("notificationclick"');
    // Dışarıdan gelen bir adres bildirime dokununca başka siteye götürmesin
    expect(sw).toContain('data.url.startsWith("/")');
    expect(readFileSync("public/icons/badge-96.png").subarray(1, 4).toString()).toBe("PNG");
  });

  it("zamanlayıcı ucu gizli anahtar olmadan çalışmaz", async () => {
    const { NextRequest } = await import("next/server");
    const { POST: cron } = await import("@/app/api/cron/notify/route");
    const prev = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "x".repeat(40);
    try {
      const call = (auth?: string) =>
        cron(new NextRequest("https://ornek.test/api/cron/notify", { method: "POST", headers: auth ? { authorization: auth } : {} }));
      expect((await call()).status).toBe(401);
      expect((await call("Bearer yanlis")).status).toBe(401);
      expect((await call(`Bearer ${"x".repeat(39)}y`)).status).toBe(401);
      process.env.CRON_SECRET = "kisa";
      expect((await call("Bearer kisa")).status).toBe(401);
    } finally {
      process.env.CRON_SECRET = prev;
    }
  });
});
