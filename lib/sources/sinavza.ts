import "server-only";
import { ReportNotReadyError, SourceAuthError, SourceError, type ExamSource, type SourceExam } from "./types";

/**
 * Sinavza (Edesis) öğrenci portalı. Resmi API değildir; portalın kendi web arayüzünün
 * çağırdığı uçlar kullanılır (bkz. docs/sinavza.md). Yalnızca okuma yapılır.
 */
const KONU_ANALIZLI_KARNE = 102;
const REPORT_HOST = "sinavzacdn.azureedge.net";
const MAX_REPORT_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

type Fetch = typeof fetch;
type Abp<T> = { success: boolean; result: T; error?: { message?: string; details?: string } | null };

type PortalExam = {
  sinavId: number;
  tarih: string;
  sinavAdi: string;
  sinavTuruAdi: string;
  toplamNet: number | null;
  raporlar: { code: number; fileUrl: string | null }[] | null;
};

export function apiBase(tenancy: string) {
  if (!/^[a-z0-9-]{2,40}$/.test(tenancy)) throw new SourceError("Geçersiz kurum kodu.");
  return `https://${tenancy}.api.sinavza.com`;
}

/** Karne yalnızca bilinen CDN'den, HTTPS ile indirilir (başka adrese istek atılmaz). */
export function isAllowedReportUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === REPORT_HOST && u.pathname.endsWith(".pdf");
  } catch {
    return false;
  }
}

export function toSourceExam(e: PortalExam): SourceExam {
  const type = e.sinavTuruAdi === "TYT" || e.sinavTuruAdi === "AYT" ? e.sinavTuruAdi : null;
  const report = (e.raporlar ?? []).find((r) => r.code === KONU_ANALIZLI_KARNE && r.fileUrl);
  return {
    externalId: String(e.sinavId),
    date: e.tarih.slice(0, 10),
    name: e.sinavAdi.trim(),
    type,
    totalNet: e.toplamNet ?? null,
    reportUrl: report?.fileUrl ?? null,
  };
}

export class SinavzaSource implements ExamSource {
  private token: string | null = null;
  private tenantId: number | null = null;
  private donemId: number | null = null;
  private readonly base: string;

  constructor(
    tenancy: string,
    private readonly credentials: { username: string; password: string },
    private readonly fetchImpl: Fetch = fetch,
  ) {
    this.base = apiBase(tenancy);
  }

  private async call<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: Abp<T> | null }> {
    const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": "tr" };
    if (this.tenantId != null) headers["Abp.TenantId"] = String(this.tenantId);
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (init.body) headers["Content-Type"] = "application/json";
    let res: Response;
    try {
      res = await this.fetchImpl(this.base + path, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    } catch {
      throw new SourceError("Sınav portalına ulaşılamadı.");
    }
    return { status: res.status, body: (await res.json().catch(() => null)) as Abp<T> | null };
  }

  async login() {
    const tenancyName = new URL(this.base).hostname.split(".")[0];
    const t = await this.call<{ state: number; tenantId: number | null }>("/api/services/app/Account/IsTenantAvailable", {
      method: "POST",
      body: JSON.stringify({ tenancyName }),
    });
    if (!t.body?.success || t.body.result?.state !== 1 || t.body.result.tenantId == null) {
      throw new SourceAuthError("Kurum kodu portalda bulunamadı.");
    }
    this.tenantId = t.body.result.tenantId;

    const r = await this.call<{ accessToken: string; requiresTwoFactorVerification?: boolean; shouldResetPassword?: boolean }>(
      "/api/TokenAuth/Authenticate",
      {
        method: "POST",
        body: JSON.stringify({
          userNameOrEmailAddress: this.credentials.username,
          password: this.credentials.password,
          rememberClient: false,
          singleSignIn: false,
        }),
      },
    );
    const result = r.body?.result;
    if (!r.body?.success || !result?.accessToken) {
      // ABP hatalı girişte 500 + "Geçersiz kullanıcı adı veya şifre" döndürür
      if (r.status === 500 || r.status === 401 || r.status === 400) throw new SourceAuthError("Kullanıcı adı veya parola kabul edilmedi.");
      throw new SourceError("Portal girişi tamamlanamadı.");
    }
    if (result.requiresTwoFactorVerification || result.shouldResetPassword) {
      throw new SourceAuthError("Portal ek doğrulama ya da parola değişikliği istiyor; önce portalda giriş yapın.");
    }
    this.token = result.accessToken;
  }

  async listExams(): Promise<SourceExam[]> {
    if (!this.token) throw new SourceError("Önce giriş yapılmalı.");
    const d = await this.call<number>("/api/services/app/Donems/GetDefaultDonem");
    if (!d.body?.success || typeof d.body.result !== "number") throw new SourceError("Dönem bilgisi alınamadı.");
    this.donemId = d.body.result;
    const l = await this.call<PortalExam[]>(`/api/services/app/OgrenciPortal/GetSinavListesi?donemId=${d.body.result}`);
    if (!l.body?.success || !Array.isArray(l.body.result)) throw new SourceError("Sınav listesi alınamadı.");
    return l.body.result.map(toSourceExam);
  }

  /**
   * Portal Aralık 2026'dan beri karne bağlantısını listede vermiyor; öğrenci panelindeki
   * "Karne" düğmesi gibi istek üzerine üretilir. Yanıt boşsa karne henüz hazır değildir.
   */
  private async generateReport(exam: SourceExam): Promise<string> {
    if (this.donemId == null) throw new SourceError("Önce sınav listesi alınmalı.");
    const r = await this.call<string | null>("/api/services/app/SinavRapor/CreateSinavRapor", {
      method: "POST",
      body: JSON.stringify({
        donemId: this.donemId,
        sinavId: Number(exam.externalId),
        ogrenciIds: [],
        code: [KONU_ANALIZLI_KARNE],
        siniflar: [],
        viewName: "",
        raporTuru: 3,
        yeniRapor: false,
      }),
    });
    if (!r.body?.success) throw new SourceError("Karne üretilemedi.");
    if (!r.body.result) throw new ReportNotReadyError("Karne henüz hazır değil.");
    return r.body.result;
  }

  async fetchReport(exam: SourceExam): Promise<Uint8Array> {
    const url = exam.reportUrl ?? (await this.generateReport(exam));
    if (!isAllowedReportUrl(url)) throw new SourceError("Karne adresi beklenen kaynaktan değil.");
    let res: Response;
    try {
      res = await this.fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    } catch {
      throw new SourceError("Karne indirilemedi.");
    }
    if (!res.ok) throw new SourceError(`Karne indirilemedi (${res.status}).`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > MAX_REPORT_BYTES) throw new SourceError("Karne dosyası çok büyük.");
    return bytes;
  }
}
