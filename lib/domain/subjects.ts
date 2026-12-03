import { trUpper } from "./text";

export type ExamType = "TYT" | "AYT";

export type SubjectDef = {
  code: string;
  examType: ExamType;
  name: string;
  shortName: string;
  parent: string | null;
  isGroup: boolean;
  questionCount: number;
  sort: number;
};

// supabase/migrations içindeki `subjects` tablosuyla birebir aynı tutulmalıdır.
export const SUBJECTS: SubjectDef[] = [
  { code: "TYT_TR", examType: "TYT", name: "Türkçe", shortName: "TRK", parent: null, isGroup: true, questionCount: 40, sort: 10 },
  { code: "TYT_SOS", examType: "TYT", name: "Sosyal Bilimler", shortName: "SOS", parent: null, isGroup: true, questionCount: 20, sort: 20 },
  { code: "TYT_TAR", examType: "TYT", name: "Tarih", shortName: "TRH", parent: "TYT_SOS", isGroup: false, questionCount: 5, sort: 21 },
  { code: "TYT_COG", examType: "TYT", name: "Coğrafya", shortName: "COĞ", parent: "TYT_SOS", isGroup: false, questionCount: 5, sort: 22 },
  { code: "TYT_FEL", examType: "TYT", name: "Felsefe", shortName: "FLS", parent: "TYT_SOS", isGroup: false, questionCount: 5, sort: 23 },
  { code: "TYT_DIN", examType: "TYT", name: "Din Kültürü", shortName: "DİN", parent: "TYT_SOS", isGroup: false, questionCount: 5, sort: 24 },
  { code: "TYT_MAT", examType: "TYT", name: "Matematik", shortName: "MAT", parent: null, isGroup: true, questionCount: 40, sort: 30 },
  { code: "TYT_MAT_M", examType: "TYT", name: "Matematik", shortName: "MAT", parent: "TYT_MAT", isGroup: false, questionCount: 30, sort: 31 },
  { code: "TYT_GEO", examType: "TYT", name: "Geometri", shortName: "GEO", parent: "TYT_MAT", isGroup: false, questionCount: 10, sort: 32 },
  { code: "TYT_FEN", examType: "TYT", name: "Fen Bilimleri", shortName: "FEN", parent: null, isGroup: true, questionCount: 20, sort: 40 },
  { code: "TYT_FIZ", examType: "TYT", name: "Fizik", shortName: "FİZ", parent: "TYT_FEN", isGroup: false, questionCount: 7, sort: 41 },
  { code: "TYT_KIM", examType: "TYT", name: "Kimya", shortName: "KİM", parent: "TYT_FEN", isGroup: false, questionCount: 7, sort: 42 },
  { code: "TYT_BIO", examType: "TYT", name: "Biyoloji", shortName: "BİY", parent: "TYT_FEN", isGroup: false, questionCount: 6, sort: 43 },

  // AYT — ÖSYM test yapısına göre; Edesis AYT raporu doğrulanınca gözden geçirilecek.
  { code: "AYT_TDE_SOS1", examType: "AYT", name: "Türk Dili ve Edebiyatı-Sosyal Bilimler 1", shortName: "TDE-SOS1", parent: null, isGroup: true, questionCount: 40, sort: 110 },
  { code: "AYT_EDB", examType: "AYT", name: "Türk Dili ve Edebiyatı", shortName: "EDB", parent: "AYT_TDE_SOS1", isGroup: false, questionCount: 24, sort: 111 },
  { code: "AYT_TAR1", examType: "AYT", name: "Tarih-1", shortName: "TAR1", parent: "AYT_TDE_SOS1", isGroup: false, questionCount: 10, sort: 112 },
  { code: "AYT_COG1", examType: "AYT", name: "Coğrafya-1", shortName: "COĞ1", parent: "AYT_TDE_SOS1", isGroup: false, questionCount: 6, sort: 113 },
  { code: "AYT_SOS2", examType: "AYT", name: "Sosyal Bilimler 2", shortName: "SOS2", parent: null, isGroup: true, questionCount: 40, sort: 120 },
  { code: "AYT_TAR2", examType: "AYT", name: "Tarih-2", shortName: "TAR2", parent: "AYT_SOS2", isGroup: false, questionCount: 11, sort: 121 },
  { code: "AYT_COG2", examType: "AYT", name: "Coğrafya-2", shortName: "COĞ2", parent: "AYT_SOS2", isGroup: false, questionCount: 11, sort: 122 },
  { code: "AYT_FEL", examType: "AYT", name: "Felsefe Grubu", shortName: "FLS", parent: "AYT_SOS2", isGroup: false, questionCount: 12, sort: 123 },
  { code: "AYT_DIN", examType: "AYT", name: "Din Kültürü", shortName: "DİN", parent: "AYT_SOS2", isGroup: false, questionCount: 6, sort: 124 },
  { code: "AYT_MAT", examType: "AYT", name: "Matematik", shortName: "MAT", parent: null, isGroup: true, questionCount: 40, sort: 130 },
  { code: "AYT_MAT_M", examType: "AYT", name: "Matematik", shortName: "MAT", parent: "AYT_MAT", isGroup: false, questionCount: 30, sort: 131 },
  { code: "AYT_GEO", examType: "AYT", name: "Geometri", shortName: "GEO", parent: "AYT_MAT", isGroup: false, questionCount: 10, sort: 132 },
  { code: "AYT_FEN", examType: "AYT", name: "Fen Bilimleri", shortName: "FEN", parent: null, isGroup: true, questionCount: 40, sort: 140 },
  { code: "AYT_FIZ", examType: "AYT", name: "Fizik", shortName: "FİZ", parent: "AYT_FEN", isGroup: false, questionCount: 14, sort: 141 },
  { code: "AYT_KIM", examType: "AYT", name: "Kimya", shortName: "KİM", parent: "AYT_FEN", isGroup: false, questionCount: 13, sort: 142 },
  { code: "AYT_BIO", examType: "AYT", name: "Biyoloji", shortName: "BİY", parent: "AYT_FEN", isGroup: false, questionCount: 13, sort: 143 },
];

export const SUBJECT_BY_CODE = new Map(SUBJECTS.map((s) => [s.code, s]));

export function subjectName(code: string): string {
  return SUBJECT_BY_CODE.get(code)?.name ?? code;
}

export function subjectsFor(type: ExamType): SubjectDef[] {
  return SUBJECTS.filter((s) => s.examType === type).sort((a, b) => a.sort - b.sort);
}

/** Grup kodu (ör. TYT_SOS) için çocuk dersler. */
export function childrenOf(code: string): SubjectDef[] {
  return SUBJECTS.filter((s) => s.parent === code).sort((a, b) => a.sort - b.sort);
}

/** Analizdeki "yaprak" dersler: çocuğu olmayan dersler (Türkçe grubu kendisi yapraktır). */
export function leafSubjects(type: ExamType): SubjectDef[] {
  return subjectsFor(type).filter((s) => childrenOf(s.code).length === 0);
}

/** Üst düzey test grupları (dashboard'daki ders netleri). */
export function topLevelSubjects(type: ExamType): SubjectDef[] {
  return subjectsFor(type).filter((s) => s.parent === null);
}

function key(s: string) {
  return trUpper(s).replace(/[^\p{L}\p{N}]/gu, "");
}

// PDF'deki ders etiketlerinden standart kodlara eşleme.
// Anahtarlar `key()` ile normalize edilmiş halidir.
const PDF_SUBJECT_ALIASES: Record<ExamType, Record<string, string>> = {
  TYT: {
    TYTTÜRKÇE: "TYT_TR",
    TYTSOSYALBİLİMLER: "TYT_SOS",
    TYTMATEMATİK: "TYT_MAT",
    TYTFENBİLİMLERİ: "TYT_FEN",
    TARİH: "TYT_TAR",
    COĞRAFYA: "TYT_COG",
    FELSEFE: "TYT_FEL",
    DİNKÜLTÜRÜ: "TYT_DIN",
    DİNKÜLTÜRÜVEAHLAKBİLGİSİ: "TYT_DIN",
    MATEMATİK: "TYT_MAT_M",
    GEOMETRİ: "TYT_GEO",
    FİZİK: "TYT_FIZ",
    KİMYA: "TYT_KIM",
    BİYOLOJİ: "TYT_BIO",
    TÜRKÇE: "TYT_TR",
  },
  AYT: {
    AYTTÜRKDİLİVEEDEBİYATISOSYALBİLİMLER1: "AYT_TDE_SOS1",
    AYTTDESOS1: "AYT_TDE_SOS1",
    AYTSOSYALBİLİMLER2: "AYT_SOS2",
    AYTSOSYALBİLİMLER: "AYT_SOS2",
    AYTMATEMATİK: "AYT_MAT",
    AYTFENBİLİMLERİ: "AYT_FEN",
    TÜRKDİLİVEEDEBİYATI: "AYT_EDB",
    EDEBİYAT: "AYT_EDB",
    TARİH1: "AYT_TAR1",
    COĞRAFYA1: "AYT_COG1",
    TARİH2: "AYT_TAR2",
    COĞRAFYA2: "AYT_COG2",
    FELSEFE: "AYT_FEL",
    FELSEFEGRUBU: "AYT_FEL",
    DİNKÜLTÜRÜ: "AYT_DIN",
    DİNKÜLTÜRÜVEAHLAKBİLGİSİ: "AYT_DIN",
    MATEMATİK: "AYT_MAT_M",
    GEOMETRİ: "AYT_GEO",
    FİZİK: "AYT_FIZ",
    KİMYA: "AYT_KIM",
    BİYOLOJİ: "AYT_BIO",
  },
};

export function mapPdfSubject(type: ExamType, label: string): string | null {
  return PDF_SUBJECT_ALIASES[type][key(label)] ?? null;
}

// AYT test grupları: PDF'deki kısa adlar ("EDE-SOS", "SOS-2", "AYT-MAT", "AYT-FEN") → grup kodu
const AYT_GROUP_KEYS: Record<string, string> = {
  EDESOS: "AYT_TDE_SOS1",
  TDESOS1: "AYT_TDE_SOS1",
  SOS1: "AYT_TDE_SOS1",
  SOS2: "AYT_SOS2",
  AYTMAT: "AYT_MAT",
  MAT: "AYT_MAT",
  AYTFEN: "AYT_FEN",
  FEN: "AYT_FEN",
};

// Aynı ders adı iki AYT testinde geçebilir ("Tarih (EDE-SOS)" = Tarih-1, "Tarih (SOS-2)" = Tarih-2)
const AYT_SECTION_BY_GROUP: Record<string, Record<string, string>> = {
  AYT_TDE_SOS1: { EDEBİYAT: "AYT_EDB", TÜRKDİLİVEEDEBİYATI: "AYT_EDB", TARİH: "AYT_TAR1", COĞRAFYA: "AYT_COG1" },
  AYT_SOS2: { TARİH: "AYT_TAR2", COĞRAFYA: "AYT_COG2", FELSEFE: "AYT_FEL", FELSEFEGRUBU: "AYT_FEL", DİNKÜLTÜRÜ: "AYT_DIN" },
  AYT_MAT: { MATEMATİK: "AYT_MAT_M", GEOMETRİ: "AYT_GEO" },
  AYT_FEN: { FİZİK: "AYT_FIZ", KİMYA: "AYT_KIM", BİYOLOJİ: "AYT_BIO" },
};

/** AYT test grubu kısa adı ("SOS-2", "AYT-MAT" …) → grup kodu */
export function mapAytGroup(label: string): string | null {
  return AYT_GROUP_KEYS[key(label)] ?? null;
}

/**
 * Konu analizindeki ders başlıkları ("Türkçe", "Matematik", "Tarih" …). AYT karnesinde
 * başlıklar "Ders (Grup)" biçimindedir: "Coğrafya (SOS-2)" → Coğrafya-2.
 */
export function mapTopicSectionSubject(type: ExamType, label: string): string | null {
  const grouped = type === "AYT" ? label.match(/^(.+?)\s*\(([^)]+)\)\s*$/) : null;
  if (grouped) {
    const group = mapAytGroup(grouped[2]);
    const hit = group ? AYT_SECTION_BY_GROUP[group]?.[key(grouped[1])] : null;
    if (hit) return hit;
  }
  return PDF_SUBJECT_ALIASES[type][key(label)] ?? null;
}

// "Son 6 sınav" tablosundaki sütunlar → kod. "T" sütunları grup toplamıdır.
// SFEL (seçmeli felsefe) TYT puanına girmez; yok sayılır.
export const TYT_HISTORY_COLUMNS: (string | null)[] = [
  "TYT_TR",
  "TYT_TAR",
  "TYT_COG",
  "TYT_FEL",
  "TYT_DIN",
  null,
  "TYT_SOS",
  "TYT_MAT_M",
  "TYT_GEO",
  "TYT_MAT",
  "TYT_FIZ",
  "TYT_KIM",
  "TYT_BIO",
  "TYT_FEN",
];

export const SCORE_TYPES = ["TYT", "SAY", "EA", "SÖZ", "DİL"] as const;
