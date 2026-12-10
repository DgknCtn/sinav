/** Kaynaktan bağımsız sınav kaydı: senkron yalnızca bu alanlara dayanır. */
export type SourceExam = {
  externalId: string;
  /** YYYY-MM-DD */
  date: string;
  name: string;
  type: "TYT" | "AYT" | null;
  /** Kaynağın kendi toplam neti (PDF'ten okunanla çapraz kontrol için) */
  totalNet: number | null;
  /** Listede hazır karne bağlantısı; yoksa karne istek üzerine üretilir (fetchReport) */
  reportUrl: string | null;
};

export interface ExamSource {
  /** Tek giriş denemesi; kimlik bilgisi reddedilirse SourceAuthError */
  login(): Promise<void>;
  listExams(): Promise<SourceExam[]>;
  fetchReport(exam: SourceExam): Promise<Uint8Array>;
}

/** Kimlik bilgisi reddedildi: senkron durur, tekrar denenmez (hesap kilitlenmesin). */
export class SourceAuthError extends Error {}

/** Geçici ya da beklenmeyen kaynak hatası; sonraki çalışmada yeniden denenir. */
export class SourceError extends Error {}

/** Karne henüz hazır değil (sonuç açıklanmamış): hata sayılmaz, sonraki kontrolde yeniden denenir. */
export class ReportNotReadyError extends Error {}
