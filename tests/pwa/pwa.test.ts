import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { POST } from "@/app/share-target/route";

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
