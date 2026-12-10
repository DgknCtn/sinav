import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { SinavzaSource, isAllowedReportUrl, toSourceExam } = await import("@/lib/sources/sinavza");
const { ReportNotReadyError, SourceAuthError, SourceError } = await import("@/lib/sources/types");

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function portal(authStatus = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.endsWith("/Account/IsTenantAvailable")) return json(200, { success: true, result: { state: 1, tenantId: 3550 } });
    if (u.endsWith("/TokenAuth/Authenticate"))
      return authStatus === 200
        ? json(200, { success: true, result: { accessToken: "tok", requiresTwoFactorVerification: false, shouldResetPassword: false } })
        : json(authStatus, { success: false, error: { message: "Kullanıcı adı ya da şifre hatalı." } });
    if (u.endsWith("/Donems/GetDefaultDonem")) return json(200, { success: true, result: 42 });
    if (u.includes("/OgrenciPortal/GetSinavListesi?donemId=42"))
      return json(200, {
        success: true,
        result: [
          { sinavId: 7, tarih: "2026-10-21T00:00:00", sinavAdi: " DEMO TYT-1 ", sinavTuruAdi: "TYT", toplamNet: 70, raporlar: [{ code: 105, fileUrl: "https://sinavzacdn.azureedge.net/a.pdf" }, { code: 102, fileUrl: "https://sinavzacdn.azureedge.net/b.pdf" }] },
          { sinavId: 8, tarih: "2026-11-01T00:00:00", sinavAdi: "LGS", sinavTuruAdi: "LGS", toplamNet: null, raporlar: [] },
        ],
      });
    if (u.endsWith("/SinavRapor/CreateSinavRapor")) {
      const body = JSON.parse(String(init?.body));
      // 7 hazır; 9 henüz değil (portal boş döner)
      return json(200, { success: true, result: body.sinavId === 7 ? "https://sinavzacdn.azureedge.net/files/uretilen.pdf" : null });
    }
    if (u === "https://sinavzacdn.azureedge.net/b.pdf" || u === "https://sinavzacdn.azureedge.net/files/uretilen.pdf") return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200 });
    return json(404, {});
  });
  return { fetchImpl, calls };
}

describe("Sinavza istemcisi", () => {
  it("kurum → giriş → dönem → liste; kurum kimliği ve token başlıkta", async () => {
    const p = portal();
    const s = new SinavzaSource("ebkurs", { username: "u", password: "p" }, p.fetchImpl as never);
    await s.login();
    const exams = await s.listExams();
    expect(p.calls[0].url).toBe("https://ebkurs.api.sinavza.com/api/services/app/Account/IsTenantAvailable");
    const list = p.calls.find((c) => c.url.includes("GetSinavListesi"))!;
    expect((list.init!.headers as Record<string, string>)["Abp.TenantId"]).toBe("3550");
    expect((list.init!.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(exams).toEqual([
      { externalId: "7", date: "2026-10-21", name: "DEMO TYT-1", type: "TYT", totalNet: 70, reportUrl: "https://sinavzacdn.azureedge.net/b.pdf" },
      { externalId: "8", date: "2026-11-01", name: "LGS", type: null, totalNet: null, reportUrl: null },
    ]);
    expect(Array.from(await s.fetchReport(exams[0]))).toEqual([37, 80, 68, 70]);
  });

  it("listede karne yoksa portalın 'Karne' akışıyla üretilir; hazır değilse ReportNotReadyError", async () => {
    const p = portal();
    const s = new SinavzaSource("ebkurs", { username: "u", password: "p" }, p.fetchImpl as never);
    await s.login();
    await s.listExams();
    const bytes = await s.fetchReport({ externalId: "7", date: "2026-12-08", name: "X", type: "TYT", totalNet: 64.75, reportUrl: null });
    expect(Array.from(bytes)).toEqual([37, 80, 68, 70]);
    const create = p.calls.find((c) => c.url.endsWith("/SinavRapor/CreateSinavRapor"))!;
    expect(JSON.parse(String(create.init!.body))).toMatchObject({ donemId: 42, sinavId: 7, code: [102], ogrenciIds: [], raporTuru: 3, yeniRapor: false });
    await expect(s.fetchReport({ externalId: "9", date: "2026-12-10", name: "Y", type: "AYT", totalNet: null, reportUrl: null })).rejects.toBeInstanceOf(ReportNotReadyError);
  });

  it("hatalı kimlik → SourceAuthError; tek deneme", async () => {
    const p = portal(401);
    const s = new SinavzaSource("ebkurs", { username: "u", password: "yanlis" }, p.fetchImpl as never);
    await expect(s.login()).rejects.toBeInstanceOf(SourceAuthError);
    expect(p.calls.filter((c) => c.url.endsWith("/TokenAuth/Authenticate"))).toHaveLength(1);
  });

  it("karne yalnızca bilinen CDN'den; geçersiz kurum kodu reddedilir", async () => {
    expect(isAllowedReportUrl("https://sinavzacdn.azureedge.net/files/x.pdf")).toBe(true);
    expect(isAllowedReportUrl("http://sinavzacdn.azureedge.net/files/x.pdf")).toBe(false);
    expect(isAllowedReportUrl("https://evil.example/sinavzacdn.azureedge.net/x.pdf")).toBe(false);
    expect(isAllowedReportUrl("https://sinavzacdn.azureedge.net.evil.example/x.pdf")).toBe(false);
    const s = new SinavzaSource("ebkurs", { username: "u", password: "p" }, portal().fetchImpl as never);
    await expect(s.fetchReport({ ...toSourceExam({ sinavId: 1, tarih: "2026-01-01", sinavAdi: "x", sinavTuruAdi: "TYT", toplamNet: 1, raporlar: [{ code: 102, fileUrl: "https://evil.example/a.pdf" }] }) })).rejects.toBeInstanceOf(SourceError);
    expect(() => new SinavzaSource("EB KURS", { username: "u", password: "p" })).toThrow(SourceError);
  });
});
