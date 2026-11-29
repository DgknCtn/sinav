import { computeNet, netsMatch } from "@/lib/domain/net";
import { formatNet } from "@/lib/domain/numbers";
import { childrenOf, SCORE_TYPES, SUBJECT_BY_CODE, subjectName } from "@/lib/domain/subjects";
import type { ExamDraft, SubjectRow } from "./types";

export type Issue = {
  level: "error" | "warning";
  /** Taslaktaki alan yolu, ör. "subjects.3.blank_count" */
  path: string;
  message: string;
};

const sum = (xs: (number | null)[]) =>
  xs.some((x) => x == null) ? null : xs.reduce<number>((a, b) => a + (b ?? 0), 0);

function label(row: SubjectRow) {
  return row.subject_code ? subjectName(row.subject_code) : (row.source_subject_name ?? "Ders");
}

/** Sınav tarihleri Türkiye saatine göredir; UTC kullanmak 00:00–03:00 arasında bugünü "gelecek" sayar. */
export function todayInIstanbul(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(now);
}

/** Kaydetmeden önce çalışan tutarlılık kontrolleri. `error` seviyesindekiler kaydı engeller. */
export function validateDraft(draft: ExamDraft, opts: { today?: string } = {}): Issue[] {
  const issues: Issue[] = [];
  const { exam } = draft;
  const today = opts.today ?? todayInIstanbul();

  // --- Başlık -------------------------------------------------------------
  if (!exam.exam_type) issues.push({ level: "error", path: "exam.exam_type", message: "Sınav türünü (TYT/AYT) seçin." });
  if (!exam.exam_name?.trim()) issues.push({ level: "error", path: "exam.exam_name", message: "Sınav adı gerekli." });
  else if (exam.exam_name.trim().length > 200) issues.push({ level: "error", path: "exam.exam_name", message: "Sınav adı en fazla 200 karakter olabilir." });
  if (exam.score_type && !(SCORE_TYPES as readonly string[]).includes(exam.score_type)) {
    issues.push({ level: "error", path: "exam.score_type", message: `Puan türü ${SCORE_TYPES.join(", ")} değerlerinden biri olmalı.` });
  }
  if (!exam.exam_date) {
    issues.push({ level: "error", path: "exam.exam_date", message: "Geçerli bir sınav tarihi girin." });
  } else if (exam.exam_date > today) {
    issues.push({ level: "error", path: "exam.exam_date", message: "Sınav tarihi gelecekte olamaz." });
  }

  // --- Ders satırları -----------------------------------------------------
  const seen = new Set<string>();
  draft.subjects.forEach((row, i) => {
    const p = `subjects.${i}`;
    if (!row.subject_code) {
      issues.push({ level: "error", path: `${p}.subject_code`, message: `"${row.source_subject_name}" için standart ders seçin.` });
      return;
    }
    const def = SUBJECT_BY_CODE.get(row.subject_code);
    if (def && exam.exam_type && def.examType !== exam.exam_type) {
      issues.push({ level: "error", path: `${p}.subject_code`, message: `${def.name} dersi ${exam.exam_type} sınavına ait değil.` });
    }
    if (seen.has(row.subject_code)) {
      issues.push({ level: "error", path: `${p}.subject_code`, message: `${label(row)} birden fazla kez girilmiş.` });
    }
    seen.add(row.subject_code);

    for (const k of ["question_count", "correct_count", "incorrect_count", "blank_count"] as const) {
      const v = row[k];
      if (v != null && (v < 0 || !Number.isInteger(v))) {
        issues.push({ level: "error", path: `${p}.${k}`, message: `${label(row)}: değerler negatif olmayan tam sayı olmalı.` });
      }
    }
    const answered = sum([row.correct_count, row.incorrect_count, row.blank_count]);
    if (row.question_count != null && answered != null && answered !== row.question_count) {
      issues.push({
        level: "error",
        path: `${p}.question_count`,
        message: `${label(row)}: doğru + yanlış + boş (${answered}) soru sayısına (${row.question_count}) eşit değil.`,
      });
    }
    const computed = computeNet(row.correct_count, row.incorrect_count);
    if (!netsMatch(row.net, computed)) {
      issues.push({
        level: "warning",
        path: `${p}.net`,
        message: `${label(row)}: PDF'deki net (${formatNet(row.net)}) ile D − Y/4 hesabı (${formatNet(computed)}) farklı. Kaynak değer korunur.`,
      });
    }
  });

  // Grup toplamı = alt derslerin toplamı
  for (const group of draft.subjects.filter((r) => r.is_group_total && r.subject_code)) {
    const kids = draft.subjects.filter((r) => r.parent_subject_code === group.subject_code);
    if (kids.length === 0) continue;
    const gi = draft.subjects.indexOf(group);
    for (const k of ["correct_count", "incorrect_count", "blank_count"] as const) {
      const s = sum(kids.map((c) => c[k]));
      if (s != null && group[k] != null && s !== group[k]) {
        issues.push({
          level: "error",
          path: `subjects.${gi}.${k}`,
          message: `${label(group)}: alt derslerin toplamı (${s}) grup değeriyle (${group[k]}) uyuşmuyor.`,
        });
      }
    }
    const netSum = sum(kids.map((c) => c.net));
    if (netSum != null && group.net != null && !netsMatch(Math.round(netSum * 100) / 100, group.net)) {
      issues.push({ level: "warning", path: `subjects.${gi}.net`, message: `${label(group)}: alt ders netlerinin toplamı grup netiyle uyuşmuyor.` });
    }
    const expected = childrenOf(group.subject_code!).map((c) => c.code);
    const missing = expected.filter((c) => !kids.some((k) => k.subject_code === c));
    if (missing.length && kids.length) {
      issues.push({ level: "warning", path: `subjects.${gi}`, message: `${label(group)}: ${missing.map(subjectName).join(", ")} satırı eksik.` });
    }
  }

  // Sınav toplamı = grup toplamları
  const tops = draft.subjects.filter((r) => r.subject_code && SUBJECT_BY_CODE.get(r.subject_code)?.parent == null);
  if (tops.length) {
    for (const [ek, sk] of [
      ["correct_count", "correct_count"],
      ["incorrect_count", "incorrect_count"],
      ["blank_count", "blank_count"],
    ] as const) {
      const s = sum(tops.map((r) => r[sk]));
      if (s != null && exam[ek] != null && s !== exam[ek]) {
        issues.push({ level: "error", path: `exam.${ek}`, message: `Toplam ${ek === "correct_count" ? "doğru" : ek === "incorrect_count" ? "yanlış" : "boş"} sayısı ders toplamıyla uyuşmuyor (${s} ≠ ${exam[ek]}).` });
      }
    }
    const netSum = sum(tops.map((r) => r.net));
    if (netSum != null && exam.total_net != null && !netsMatch(Math.round(netSum * 100) / 100, exam.total_net)) {
      issues.push({ level: "warning", path: "exam.total_net", message: `Toplam net (${formatNet(exam.total_net)}) ders netlerinin toplamıyla (${formatNet(netSum)}) uyuşmuyor.` });
    }
  }

  // --- Sıralamalar --------------------------------------------------------
  for (const [r, n, name] of [
    ["rank_general", "participants_general", "Genel"],
    ["rank_institution", "participants_institution", "Kurum"],
    ["rank_branch", "participants_branch", "Şube"],
    ["rank_class", "participants_class", "Sınıf"],
  ] as const) {
    const rank = exam[r];
    const total = exam[n];
    if (rank != null && (!Number.isInteger(rank) || rank <= 0)) {
      issues.push({ level: "error", path: `exam.${r}`, message: `${name} sıralaması pozitif bir tam sayı olmalı.` });
    }
    if (total != null && (!Number.isInteger(total) || total <= 0)) {
      issues.push({ level: "error", path: `exam.${n}`, message: `${name} katılımcı sayısı pozitif bir tam sayı olmalı.` });
    }
    if (rank != null && total != null && rank > total) {
      issues.push({ level: "error", path: `exam.${r}`, message: `${name} sıralaması katılımcı sayısından büyük olamaz.` });
    }
  }

  // --- Soru bazlı sonuçlar ile ders sonuçlarının çapraz kontrolü -----------
  const bySubject = new Map<string, { c: number; w: number; b: number }>();
  const qKeys = new Set<string>();
  draft.questions.forEach((q, i) => {
    const k = `${q.subject_code}:${q.question_no}`;
    if (qKeys.has(k)) issues.push({ level: "error", path: `questions.${i}`, message: `${subjectName(q.subject_code)} ${q.question_no}. soru iki kez var.` });
    qKeys.add(k);
    const agg = bySubject.get(q.subject_code) ?? { c: 0, w: 0, b: 0 };
    if (q.outcome === "correct") agg.c++;
    else if (q.outcome === "wrong") agg.w++;
    else agg.b++;
    bySubject.set(q.subject_code, agg);
  });
  for (const [code, agg] of bySubject) {
    const i = draft.subjects.findIndex((r) => r.subject_code === code);
    const row = draft.subjects[i];
    if (!row) continue;
    if (
      (row.correct_count != null && row.correct_count !== agg.c) ||
      (row.incorrect_count != null && row.incorrect_count !== agg.w) ||
      (row.blank_count != null && row.blank_count !== agg.b)
    ) {
      issues.push({
        level: "warning",
        path: `subjects.${i}`,
        message: `${subjectName(code)}: konu analizindeki sonuçlar (${agg.c}D/${agg.w}Y/${agg.b}B) ders tablosuyla (${row.correct_count}D/${row.incorrect_count}Y/${row.blank_count}B) uyuşmuyor.`,
      });
    }
  }

  // --- Geçmiş tablosundaki güncel satır ile karşılaştırma ----------------
  const current = draft.history.find((h) => h.is_current);
  if (current) {
    if (!netsMatch(current.total_net, exam.total_net)) {
      issues.push({ level: "warning", path: "exam.total_net", message: "Geçmiş sınavlar tablosundaki toplam net, bu sınavın netiyle uyuşmuyor." });
    }
    if (current.rank_general != null && exam.rank_general != null && current.rank_general !== exam.rank_general) {
      issues.push({ level: "warning", path: "exam.rank_general", message: "Geçmiş sınavlar tablosundaki sıralama, bu sınavın sıralamasıyla uyuşmuyor." });
    }
  }

  return issues;
}

export function hasBlockingIssues(issues: Issue[]) {
  return issues.some((i) => i.level === "error");
}
