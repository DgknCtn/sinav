import { computeNet } from "@/lib/domain/net";
import { round2 } from "@/lib/domain/numbers";
import { childrenOf, subjectsFor, type ExamType } from "@/lib/domain/subjects";
import { emptyDraft, type ExamDraft, type SubjectRow } from "@/lib/parser/types";

/** Elle giriş için seçilen sınav türünün ders şablonu. */
export function manualDraft(type: ExamType): ExamDraft {
  const d = emptyDraft();
  d.exam.exam_type = type;
  d.exam.score_type = type === "TYT" ? "TYT" : null;
  d.subjects = subjectsFor(type).map<SubjectRow>((s) => ({
    subject_code: s.code,
    parent_subject_code: s.parent,
    is_group_total: s.parent === null,
    source_subject_name: null,
    question_count: s.questionCount,
    correct_count: null,
    incorrect_count: null,
    blank_count: null,
    net: null,
    computed_net: null,
    reference_avg: null,
  }));
  return recalcManual(d);
}

const sumOrNull = (xs: (number | null)[]) =>
  xs.length === 0 || xs.some((x) => x == null) ? null : xs.reduce<number>((a, b) => a + (b ?? 0), 0);

/**
 * Elle girişte türetilen alanları yeniden hesaplar:
 * boş = soru − doğru − yanlış, net = D − Y/4, grup ve sınav toplamları alt satırların toplamı.
 */
export function recalcManual(draft: ExamDraft): ExamDraft {
  const rows = draft.subjects.map((r) => ({ ...r }));
  const isParent = (code: string | null) => !!code && childrenOf(code).length > 0;

  for (const r of rows) {
    if (isParent(r.subject_code)) continue;
    if (r.question_count != null && r.correct_count != null && r.incorrect_count != null) {
      const b = r.question_count - r.correct_count - r.incorrect_count;
      r.blank_count = b >= 0 ? b : null;
    }
    r.net = computeNet(r.correct_count, r.incorrect_count);
    r.computed_net = r.net;
  }
  for (const g of rows) {
    if (!isParent(g.subject_code)) continue;
    const kids = rows.filter((r) => r.parent_subject_code === g.subject_code);
    g.question_count = sumOrNull(kids.map((k) => k.question_count));
    g.correct_count = sumOrNull(kids.map((k) => k.correct_count));
    g.incorrect_count = sumOrNull(kids.map((k) => k.incorrect_count));
    g.blank_count = sumOrNull(kids.map((k) => k.blank_count));
    const net = sumOrNull(kids.map((k) => k.net));
    g.net = net == null ? null : round2(net);
    g.computed_net = computeNet(g.correct_count, g.incorrect_count);
  }
  // AYT'de öğrenci yalnızca puan türünün testlerine girer: hiç doldurulmamış testler
  // toplama katılmaz (boş = girilmedi, 0 değildir).
  const tops = rows.filter((r) => r.parent_subject_code === null && isTaken(rows, r));
  const total = sumOrNull(tops.map((t) => t.net));
  const takenCodes = tops.map((t) => t.subject_code!).filter(Boolean);
  return {
    ...draft,
    subjects: rows,
    exam: {
      ...draft.exam,
      score_type: draft.exam.exam_type === "AYT" ? (inferAytScoreType(takenCodes) ?? draft.exam.score_type) : draft.exam.score_type,
      question_count: sumOrNull(tops.map((t) => t.question_count)),
      correct_count: sumOrNull(tops.map((t) => t.correct_count)),
      incorrect_count: sumOrNull(tops.map((t) => t.incorrect_count)),
      blank_count: sumOrNull(tops.map((t) => t.blank_count)),
      total_net: total == null ? null : round2(total),
    },
  };
}

/** Testin herhangi bir satırına doğru veya yanlış girilmiş mi? */
function isTaken(rows: SubjectRow[], top: SubjectRow) {
  const own = [top, ...rows.filter((r) => r.parent_subject_code === top.subject_code)];
  return own.some((r) => r.correct_count != null || r.incorrect_count != null);
}

/** ÖSYM puan türleri: girilen AYT testlerinden puan türü çıkarımı. */
export function inferAytScoreType(taken: string[]): "SAY" | "EA" | "SÖZ" | null {
  const has = (c: string) => taken.includes(c);
  if (has("AYT_MAT") && has("AYT_FEN") && !has("AYT_TDE_SOS1") && !has("AYT_SOS2")) return "SAY";
  if (has("AYT_MAT") && has("AYT_TDE_SOS1") && !has("AYT_FEN") && !has("AYT_SOS2")) return "EA";
  if (has("AYT_TDE_SOS1") && has("AYT_SOS2") && !has("AYT_MAT") && !has("AYT_FEN")) return "SÖZ";
  return null;
}
