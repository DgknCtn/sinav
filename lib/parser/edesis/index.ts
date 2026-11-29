import { computeNet } from "@/lib/domain/net";
import { parseTrDate, parseTrInt, parseTrNumber } from "@/lib/domain/numbers";
import {
  mapPdfSubject,
  mapTopicSectionSubject,
  SUBJECT_BY_CODE,
  TYT_HISTORY_COLUMNS,
  type ExamType,
} from "@/lib/domain/subjects";
import { normalizeName, resolveLigatures, squish, trUpper } from "@/lib/domain/text";
import {
  extractPages,
  lineText,
  nearestColumn,
  toLines,
  type Cell,
  type Line,
  type PageText,
} from "../pdf-text";
import {
  emptyDraft,
  type Confidence,
  type ExamDraft,
  type HistoryRow,
  type ParseResult,
  type QuestionRow,
  type ScoreRow,
  type SubjectRow,
} from "../types";

export const PARSER_VERSION = "edesis-1.0.0";

/** Başlık karşılaştırması için Türkçe karakterleri sadeleştirir: "SİNİF" → "SINIF" */
function plain(s: string): string {
  return trUpper(s)
    .replace(/İ/g, "I")
    .replace(/Ş/g, "S")
    .replace(/Ç/g, "C")
    .replace(/Ğ/g, "G")
    .replace(/Ö/g, "O")
    .replace(/Ü/g, "U")
    .replace(/[^A-Z0-9]/g, "");
}

/** "MİKROORİJİNAL TYT-1(MİKROORİJİNAL TYT-1)" → "MİKROORİJİNAL TYT-1" */
export function cleanExamName(raw: string): string {
  const name = squish(raw);
  const idx = name.indexOf("(");
  if (idx > 0) {
    const outer = name.slice(0, idx).trim();
    const inner = name.slice(idx + 1).replace(/\)$/, "").replace(/…$/, "").trim();
    const o = normalizeName(outer);
    const i = normalizeName(inner);
    if (o && i && (i.startsWith(o) || o.startsWith(i))) return outer;
  }
  return name.replace(/…$/, "").trim();
}

type Ctx = {
  draft: ExamDraft;
  confidence: Record<string, Confidence>;
  warnings: string[];
};

function findLine(lines: Line[], pred: (text: string) => boolean, from = 0): number {
  for (let i = from; i < lines.length; i++) if (pred(plain(lineText(lines[i])))) return i;
  return -1;
}

// ---------------------------------------------------------------------------
// Başlık
// ---------------------------------------------------------------------------
const HEADER_LABELS: Record<string, "name" | "number" | "exam_name" | "booklet" | "date" | "class"> = {
  ADSOYAD: "name",
  NUMARA: "number",
  SINAVADI: "exam_name",
  KITAPCIK: "booklet",
  SINAVTARIHI: "date",
  SINIF: "class",
};

function parseHeader(lines: Line[], ctx: Ctx) {
  const { draft, confidence } = ctx;
  if (lines[0]) draft.student.institution = squish(lineText(lines[0]));

  for (const line of lines) {
    line.cells.forEach((cell, i) => {
      const field = HEADER_LABELS[plain(cell.text)];
      if (!field) return;
      const next = line.cells[i + 1];
      if (!next || HEADER_LABELS[plain(next.text)]) return;
      const value = squish(next.text);
      switch (field) {
        case "name":
          draft.student.name = value;
          break;
        case "number":
          draft.student.number = value;
          break;
        case "class":
          draft.student.class_name = value;
          break;
        case "booklet":
          draft.exam.booklet = value;
          break;
        case "exam_name":
          draft.exam.exam_name = cleanExamName(value);
          confidence["exam.exam_name"] = "high";
          break;
        case "date": {
          draft.exam.exam_date = parseTrDate(value);
          confidence["exam.exam_date"] = draft.exam.exam_date ? "high" : "low";
          break;
        }
      }
    });
  }
  if (!draft.exam.exam_name) confidence["exam.exam_name"] = "low";
  if (!draft.exam.exam_date) confidence["exam.exam_date"] = "low";
}

// ---------------------------------------------------------------------------
// Ders analizi
// ---------------------------------------------------------------------------
type CountKey = "question_count" | "correct_count" | "incorrect_count" | "blank_count" | "net" | "reference_avg";
const SUBJECT_COLUMNS: Record<string, CountKey> = {
  SORU: "question_count",
  DOGRU: "correct_count",
  YANLIS: "incorrect_count",
  BOS: "blank_count",
  NET: "net",
  ORT: "reference_avg",
};

function detectExamType(labels: string[]): ExamType | null {
  if (labels.some((l) => /^TYT[-\s]/.test(trUpper(l)))) return "TYT";
  if (labels.some((l) => /^AYT[-\s]/.test(trUpper(l)))) return "AYT";
  return null;
}

/** Boş hücreleri D + Y + B = Soru kuralıyla tamamlar. */
function fillCounts(row: SubjectRow, path: string, ctx: Ctx) {
  const keys = ["correct_count", "incorrect_count", "blank_count"] as const;
  const q = row.question_count;
  if (q == null) return;
  const missing = keys.filter((k) => row[k] == null);
  if (missing.length === 0) return;
  const known = keys.reduce((s, k) => s + (row[k] ?? 0), 0);
  if (missing.length === 1) {
    const v = q - known;
    if (v >= 0) {
      row[missing[0]] = v;
      ctx.confidence[`${path}.${missing[0]}`] = "medium";
    }
  } else if (known === q) {
    for (const k of missing) {
      row[k] = 0;
      ctx.confidence[`${path}.${k}`] = "medium";
    }
  }
}

function parseSubjects(lines: Line[], ctx: Ctx): ExamType | null {
  const { draft } = ctx;
  const headerIdx = findLine(lines, (t) => t.includes("SORU") && t.includes("DOGRU") && t.includes("NET"));
  if (headerIdx < 0) {
    ctx.warnings.push("Ders analizi tablosu bulunamadı.");
    return null;
  }
  const columns = lines[headerIdx].cells
    .map((c) => ({ key: SUBJECT_COLUMNS[plain(c.text)], center: (c.x + c.x2) / 2, x: c.x }))
    .filter((c): c is { key: CountKey; center: number; x: number } => Boolean(c.key));
  const firstValueX = Math.min(...columns.map((c) => c.x));

  type RawRow = { label: string; values: Partial<Record<CountKey, string>> };
  const raw: RawRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = lines[i].cells;
    const labelCells = cells.filter((c) => c.x2 < firstValueX - 5);
    if (labelCells.length === 0) break;
    const label = squish(labelCells.map((c) => c.text).join(" "));
    const values: RawRow["values"] = {};
    for (const c of cells.filter((c) => !labelCells.includes(c))) {
      const key = nearestColumn(c, columns);
      if (key) values[key] = c.text;
    }
    raw.push({ label, values });
    if (plain(label) === "TOPLAM") break;
  }

  const type = detectExamType(raw.map((r) => r.label));
  draft.exam.exam_type = type;
  ctx.confidence["exam.exam_type"] = type ? "high" : "low";
  if (!type) {
    ctx.warnings.push("Sınav türü (TYT/AYT) belirlenemedi; lütfen seçin.");
    return null;
  }

  let pending: SubjectRow[] = [];
  for (const r of raw) {
    const toRow = (): SubjectRow => ({
      subject_code: null,
      parent_subject_code: null,
      is_group_total: false,
      source_subject_name: r.label,
      question_count: parseTrInt(r.values.question_count),
      correct_count: parseTrInt(r.values.correct_count),
      incorrect_count: parseTrInt(r.values.incorrect_count),
      blank_count: parseTrInt(r.values.blank_count),
      net: parseTrNumber(r.values.net),
      computed_net: null,
      reference_avg: parseTrNumber(r.values.reference_avg),
    });

    if (plain(r.label) === "TOPLAM") {
      const t = toRow();
      fillCounts(t, "exam", ctx);
      Object.assign(draft.exam, {
        question_count: t.question_count,
        correct_count: t.correct_count,
        incorrect_count: t.incorrect_count,
        blank_count: t.blank_count,
        total_net: t.net,
      });
      ctx.confidence["exam.total_net"] = t.net != null ? "high" : "low";
      continue;
    }

    const row = toRow();
    const isGroup = /^(TYT|AYT)[-\s]/.test(trUpper(r.label));
    row.subject_code = mapPdfSubject(type, r.label);
    if (!row.subject_code) ctx.warnings.push(`Tanınmayan ders etiketi: "${r.label}". Lütfen eşleştirin.`);
    row.computed_net = computeNet(row.correct_count, row.incorrect_count);

    if (isGroup) {
      row.is_group_total = true;
      for (const child of pending) child.parent_subject_code = row.subject_code;
      pending = [];
    } else {
      // Alt dersin üst grubu, katalogdan da doğrulanabilir
      row.parent_subject_code = row.subject_code
        ? (SUBJECT_BY_CODE.get(row.subject_code)?.parent ?? null)
        : null;
      pending.push(row);
    }
    draft.subjects.push(row);
  }

  draft.subjects.forEach((row, i) => {
    const path = `subjects.${i}`;
    for (const k of ["question_count", "correct_count", "incorrect_count", "blank_count", "net"] as const) {
      if (row[k] != null) ctx.confidence[`${path}.${k}`] = "high";
    }
    fillCounts(row, path, ctx);
    row.computed_net = computeNet(row.correct_count, row.incorrect_count);
  });
  if (pending.length > 0) {
    ctx.warnings.push("Bazı alt derslerin bağlı olduğu test grubu bulunamadı.");
  }
  return type;
}

// ---------------------------------------------------------------------------
// Puan ve sıralamalar
// ---------------------------------------------------------------------------
type RankKey = "score" | "rank_general" | "rank_institution" | "rank_branch" | "rank_class";

function parseScores(lines: Line[], ctx: Ctx) {
  const { draft } = ctx;
  const headerIdx = findLine(lines, (t) => t.includes("PUANTURU"));
  if (headerIdx < 0) {
    ctx.warnings.push("Puan ve sıralama tablosu bulunamadı.");
    return;
  }
  const columns: { key: string; center: number }[] = [];
  for (const c of lines[headerIdx].cells) {
    const p = plain(c.text);
    const center = (c.x + c.x2) / 2;
    const map: Record<string, RankKey> = {
      PUAN: "score",
      GENEL: "rank_general",
      KURUM: "rank_institution",
      SUBE: "rank_branch",
      SINIF: "rank_class",
    };
    if (map[p]) columns.push({ key: map[p], center });
    const osym = p.match(/^OSYM(\d{2,4})$/);
    if (osym) {
      const y = osym[1].length === 2 ? `20${osym[1]}` : osym[1];
      columns.push({ key: `osym:${y}`, center });
    }
  }

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = lines[i].cells;
    if (cells.length < 2) break;
    const first = squish(cells[0].text);
    const isParticipants = plain(first).startsWith("KATILIMCI");
    if (!isParticipants && !/^[\p{L}]{2,4}$/u.test(first)) break;

    const values: Record<string, string> = {};
    for (const c of cells.slice(1)) {
      const key = nearestColumn(c, columns, 30);
      if (key) values[key] = c.text;
    }

    if (isParticipants) {
      draft.exam.participants_general = parseTrInt(values.rank_general);
      draft.exam.participants_institution = parseTrInt(values.rank_institution);
      draft.exam.participants_branch = parseTrInt(values.rank_branch);
      draft.exam.participants_class = parseTrInt(values.rank_class);
      ctx.confidence["exam.participants_general"] = draft.exam.participants_general ? "high" : "low";
      break;
    }

    const osym: Record<string, number | null> = {};
    for (const [k, v] of Object.entries(values)) {
      if (k.startsWith("osym:")) osym[k.slice(5)] = parseTrInt(v);
    }
    const row: ScoreRow = {
      score_type: trUpper(first),
      score: parseTrNumber(values.score),
      rank_general: parseTrInt(values.rank_general),
      rank_institution: parseTrInt(values.rank_institution),
      rank_branch: parseTrInt(values.rank_branch),
      rank_class: parseTrInt(values.rank_class),
      osym_equivalent_ranks: osym,
    };
    draft.scores.push(row);
  }

  const primary =
    draft.scores.find((s) => s.score_type === draft.exam.exam_type) ?? draft.scores[0];
  if (primary) {
    Object.assign(draft.exam, {
      score: primary.score,
      score_type: primary.score_type,
      rank_general: primary.rank_general,
      rank_institution: primary.rank_institution,
      rank_branch: primary.rank_branch,
      rank_class: primary.rank_class,
      osym_equivalent_ranks: Object.keys(primary.osym_equivalent_ranks).length
        ? primary.osym_equivalent_ranks
        : null,
    });
    ctx.confidence["exam.rank_general"] = primary.rank_general ? "high" : "low";
    ctx.confidence["exam.score"] = primary.score != null ? "high" : "low";
  }
}

// ---------------------------------------------------------------------------
// Son N sınavın sonuçları
// ---------------------------------------------------------------------------
function parseHistory(lines: Line[], ctx: Ctx, type: ExamType | null) {
  const { draft } = ctx;
  const headerIdx = findLine(lines, (t) => t.includes("SINAVADI") && t.includes("TARIHI"));
  if (headerIdx < 0) return;

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cells = lines[i].cells;
    if (cells.length < 4) continue;
    const rowNo = parseTrInt(cells[0].text);
    const date = parseTrDate(cells[1].text);
    if (rowNo == null || !date) continue;

    const nameCell = cells[2];
    const tokens = cells
      .slice(3)
      .flatMap((c: Cell) => c.text.split(/\s+/))
      .filter(Boolean);
    const rankToken = tokens.at(-1) ?? "";
    const rankMatch = rankToken.match(/^([\d.]+)\/([\d.]+)$/);
    const totalNet = parseTrNumber(rankMatch ? tokens.at(-2) : tokens.at(-1));
    const valueTokens = rankMatch ? tokens.slice(0, -2) : tokens.slice(0, -1);

    const subjectNets: Record<string, number | null> = {};
    if (type === "TYT" && valueTokens.length === TYT_HISTORY_COLUMNS.length) {
      TYT_HISTORY_COLUMNS.forEach((code, idx) => {
        if (code) subjectNets[code] = parseTrNumber(valueTokens[idx]);
      });
    } else if (valueTokens.length > 0) {
      ctx.warnings.push(
        `Geçmiş sınav tablosunun ${rowNo}. satırında ders netleri ayrıştırılamadı; yalnızca toplam net ve sıralama alındı.`,
      );
    }

    const examName = cleanExamName(nameCell.text);
    const row: HistoryRow = {
      row_no: rowNo,
      exam_name: examName,
      exam_date: date,
      total_net: totalNet,
      rank_general: rankMatch ? parseTrInt(rankMatch[1]) : null,
      participants_general: rankMatch ? parseTrInt(rankMatch[2]) : null,
      subject_nets: subjectNets,
      is_current: false,
    };
    draft.history.push(row);
  }

  // İçe aktarılan sınavın kendisine karşılık gelen satır
  const current = draft.history.find(
    (h) =>
      h.exam_date === draft.exam.exam_date &&
      draft.exam.exam_name != null &&
      namesLikelySame(h.exam_name, draft.exam.exam_name),
  );
  if (current) current.is_current = true;
}

/** Kesik ("…") adları da dikkate alarak iki sınav adının aynı olup olmadığı. */
export function namesLikelySame(a: string, b: string): boolean {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (!long.startsWith(short)) return false;
  // "deneme 1" ile "deneme 10" aynı sınav değildir: sayı ortadan bölünemez
  return !(/\d$/.test(short) && /^\d/.test(long.slice(short.length)));
}

// ---------------------------------------------------------------------------
// Konu analizi (soru bazlı)
// ---------------------------------------------------------------------------
type AnswerKey = "DC" | "OC" | "SO" | "CZM";

function parseTopics(pages: PageText[], ctx: Ctx, type: ExamType) {
  const { draft } = ctx;
  for (const page of pages) {
    const lines = toLines(page.items);
    const titleIdx = findLine(lines, (t) => t.includes("KONUANALIZI"));
    if (titleIdx < 0) continue;
    const headerIdx = findLine(lines, (t) => t.includes("KONU") && t.includes("DC") && t.includes("OC"), titleIdx + 1);
    if (headerIdx < 0) continue;

    const header = lines[headerIdx];
    const noCells = header.cells.filter((c) => plain(c.text) === "NO");
    const groups = noCells.map((no, gi) => {
      const start = no.x - 12;
      const end = noCells[gi + 1] ? noCells[gi + 1].x - 12 : page.width;
      const cols = header.cells
        .filter((c) => c.x >= start && c.x < end)
        .map((c) => ({ key: plain(c.text) as AnswerKey | "NO" | "KONU", center: (c.x + c.x2) / 2, x: c.x }));
      const dc = cols.find((c) => c.key === "DC");
      return {
        start,
        end,
        noX: no.x,
        dcX: dc?.x ?? end,
        answerCols: cols
          .filter((c): c is { key: AnswerKey; center: number; x: number } =>
            ["DC", "OC", "SO", "CZM"].includes(c.key),
          ),
      };
    });

    const footerY = page.height - 20;
    const bodyItems = page.items.filter((it) => it.y > header.y + 3 && it.y < footerY);

    for (const g of groups) {
      const groupLines = toLines(bodyItems.filter((it) => it.x >= g.start && it.x < g.end));
      let subject: string | null = null;
      for (const line of groupLines) {
        const first = line.cells[0];
        const qNo = parseTrInt(first.text);
        if (qNo == null || first.x > g.noX + 15) {
          // Ders başlığı satırı
          const label = resolveLigatures(squish(lineText(line)));
          const mapped = mapTopicSectionSubject(type, label);
          if (mapped) subject = mapped;
          else if (line.cells.length === 1 && first.x < g.noX + 5) {
            subject = null;
            ctx.warnings.push(`Konu analizinde tanınmayan ders başlığı: "${label}".`);
          }
          continue;
        }
        if (!subject) continue;

        const topicCells = line.cells.slice(1).filter((c) => c.x2 <= g.dcX - 2);
        const answerCells = line.cells.slice(1).filter((c) => !topicCells.includes(c));
        const answers: Partial<Record<AnswerKey, string>> = {};
        for (const c of answerCells) {
          const k = nearestColumn(c, g.answerCols, 9);
          if (k) answers[k] = squish(c.text);
        }

        const rawLabel = squish(topicCells.map((c) => c.text).join(" "));
        const correctAnswer = answers.DC || null;
        const studentAnswer = answers.OC || null;
        let outcome: QuestionRow["outcome"];
        if (answers.SO === "+") outcome = "correct";
        else if (answers.SO === "-" || answers.SO === "−") outcome = "wrong";
        else if (!studentAnswer) outcome = "blank";
        else outcome = studentAnswer === correctAnswer ? "correct" : "wrong";

        draft.questions.push({
          subject_code: subject,
          question_no: qNo,
          source_topic_label: rawLabel ? rawLabel.replace(/\u0000/g, "?") : null,
          topic_name: rawLabel ? resolveLigatures(rawLabel) : null,
          correct_answer: correctAnswer,
          student_answer: studentAnswer,
          outcome,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------

export async function parseEdesisPdf(data: Uint8Array): Promise<ParseResult> {
  const pages = await extractPages(data);
  const ctx: Ctx = { draft: emptyDraft(), confidence: {}, warnings: [] };
  const { draft } = ctx;

  const page1 = toLines(pages[0].items);
  const dersIdx = findLine(page1, (t) => t === "DERSANALIZI");
  const puanIdx = findLine(page1, (t) => t.startsWith("PUANVESIRALAMALAR"));
  const sonIdx = findLine(page1, (t) => /^SON\d+SINAVIN/.test(t));

  if (dersIdx < 0) {
    return {
      parserVersion: PARSER_VERSION,
      template: "unknown",
      draft,
      confidence: {},
      warnings: [
        "Bu PDF tanınan Edesis sonuç şablonuna uymuyor. Alanları elle doldurabilirsiniz.",
      ],
    };
  }

  parseHeader(page1.slice(0, dersIdx), ctx);
  const subjectsEnd = puanIdx > 0 ? puanIdx : sonIdx > 0 ? sonIdx : page1.length;
  const type = parseSubjects(page1.slice(dersIdx + 1, subjectsEnd), ctx);
  if (puanIdx > 0) parseScores(page1.slice(puanIdx + 1, sonIdx > 0 ? sonIdx : page1.length), ctx);
  else ctx.warnings.push("Puan ve sıralama bilgisi bu PDF'de bulunamadı.");
  if (sonIdx > 0) parseHistory(page1.slice(sonIdx + 1), ctx, type);

  const note = page1.find((l) => plain(lineText(l)).startsWith("PUANHESAPLAMALARINDA"));
  if (note) {
    draft.exam.score_coefficient_note = squish(
      note.cells.filter((c) => !/^\d{2}\.\d{2}\.\d{4}/.test(c.text)).map((c) => c.text).join(" "),
    );
  }

  if (type) parseTopics(pages, ctx, type);
  if (type && draft.questions.length === 0) {
    ctx.warnings.push("Bu sınav raporunda konu bazlı sonuç bulunamadı.");
  }
  if (type === "AYT") {
    ctx.warnings.push(
      "AYT rapor şablonu henüz örnek bir PDF ile doğrulanmadı; lütfen tüm alanları dikkatle kontrol edin.",
    );
  }

  return {
    parserVersion: PARSER_VERSION,
    template: type === "TYT" ? "edesis-tyt-v1" : "edesis-generic",
    draft,
    confidence: ctx.confidence,
    warnings: [...new Set(ctx.warnings)],
  };
}
