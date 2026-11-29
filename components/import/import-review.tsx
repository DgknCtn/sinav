"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { AlertTriangleIcon, CheckCircle2Icon, ExternalLinkIcon, InfoIcon, Loader2Icon, XCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateExamAction } from "@/lib/exams/actions";
import { NativeSelect } from "@/components/ui/native-select";
import { cancelImportAction, confirmImportAction, type ConfirmActionState } from "@/lib/import/actions";
import { recalcManual } from "@/lib/import/manual";
import type { DuplicateInfo } from "@/lib/import/service";
import { computeNet, netsMatch } from "@/lib/domain/net";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { childrenOf, SCORE_TYPES, SUBJECT_BY_CODE, subjectName, subjectsFor, type ExamType } from "@/lib/domain/subjects";
import type { Confidence, ExamDraft, QuestionRow, SubjectRow } from "@/lib/parser/types";
import { validateDraft, type Issue } from "@/lib/parser/validate";
import { cn } from "@/lib/utils";
import { NumInput } from "./num-input";

type Props = {
  /** import: içe aktarma onayı · edit: kayıtlı sınavın düzeltilmesi */
  mode?: "import" | "edit";
  importId?: string;
  examId?: string;
  sourceKind: "pdf" | "manual";
  initialDraft: ExamDraft;
  confidence: Record<string, Confidence>;
  parserWarnings: string[];
  duplicates: DuplicateInfo | null;
  pdfUrl: string | null;
  filename: string | null;
};

const COUNT_FIELDS = [
  ["question_count", "Soru"],
  ["correct_count", "D"],
  ["incorrect_count", "Y"],
  ["blank_count", "B"],
] as const;

export function ImportReview(props: Props) {
  const { importId, examId, sourceKind, confidence, parserWarnings, duplicates, pdfUrl, filename } = props;
  const editing = props.mode === "edit";
  const manual = sourceKind === "manual";
  const [reason, setReason] = useState("");
  const [draft, setDraft] = useState<ExamDraft>(props.initialDraft);
  const [historyRows, setHistoryRows] = useState<number[]>(() =>
    props.initialDraft.history
      .filter((h) => !h.is_current && !duplicates?.historyExisting[h.row_no])
      .map((h) => h.row_no),
  );
  const [upgrade, setUpgrade] = useState<boolean>(Boolean(duplicates?.upgradeCandidate));
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [serverState, setServerState] = useState<ConfirmActionState>(undefined);
  const [pending, startTransition] = useTransition();

  const issues = useMemo(() => validateDraft(draft), [draft]);
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  const issueAt = (path: string) => issues.find((i) => i.path === path || i.path.startsWith(`${path}.`));
  const hasDuplicate = !editing && Boolean(duplicates && (duplicates.likely.length || duplicates.sameFile.length));
  const needsConsent = hasDuplicate && !upgrade && !allowDuplicate;

  function update(fn: (d: ExamDraft) => ExamDraft) {
    setDraft((d) => {
      const next = fn(structuredClone(d));
      return manual ? recalcManual(next) : next;
    });
    setServerState(undefined);
  }

  function setExam<K extends keyof ExamDraft["exam"]>(key: K, value: ExamDraft["exam"][K]) {
    update((d) => {
      d.exam[key] = value;
      return d;
    });
  }

  function setSubject(i: number, patch: Partial<SubjectRow>) {
    update((d) => {
      d.subjects[i] = { ...d.subjects[i], ...patch };
      const r = d.subjects[i];
      r.computed_net = computeNet(r.correct_count, r.incorrect_count);
      return d;
    });
  }

  function setQuestion(i: number, outcome: QuestionRow["outcome"]) {
    update((d) => {
      d.questions[i] = { ...d.questions[i], outcome };
      return d;
    });
  }

  function changeType(type: ExamType) {
    update((d) => {
      d.exam.exam_type = type;
      return d;
    });
  }

  function save() {
    startTransition(async () => {
      if (editing) {
        setServerState(await updateExamAction({ examId: examId!, draft, reason }));
        return;
      }
      const res = await confirmImportAction({
        importId: importId!,
        draft,
        historyRows,
        upgradeExamId: upgrade ? (duplicates?.upgradeCandidate?.id ?? null) : null,
        allowDuplicate,
      });
      setServerState(res);
    });
  }

  const subjectOptions = draft.exam.exam_type ? subjectsFor(draft.exam.exam_type) : [];
  const questionsBySubject = groupQuestions(draft.questions);
  const historyCount = draft.history.filter((h) => historyRows.includes(h.row_no) && !h.is_current).length;

  return (
    <div className={cn("grid gap-6", pdfUrl && "lg:grid-cols-[minmax(0,1fr)_420px]")}>
      <div className="min-w-0 space-y-6">
        {parserWarnings.length > 0 && (
          <Alert>
            <InfoIcon />
            <AlertTitle>Ayrıştırma notları</AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                {parserWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {!editing && duplicates?.upgradeCandidate && (
          <Alert>
            <InfoIcon />
            <AlertTitle>Bu sınavın özet kaydı zaten var</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                “{duplicates.upgradeCandidate.exam_name}” daha önce bir PDF&apos;deki geçmiş tablosundan yalnızca netlerle
                oluşturulmuştu. Bu PDF ile kayıt tamamlanabilir.
              </p>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={upgrade} onChange={(e) => setUpgrade(e.target.checked)} />
                Mevcut özet kaydı bu PDF&apos;deki verilerle tamamla (önerilen)
              </label>
            </AlertDescription>
          </Alert>
        )}

        {hasDuplicate && !upgrade && (
          <Alert variant="destructive">
            <AlertTriangleIcon />
            <AlertTitle>Muhtemel mükerrer kayıt</AlertTitle>
            <AlertDescription className="space-y-2">
              {duplicates!.sameFile.length > 0 && <p>Bu PDF dosyası daha önce yüklenip kaydedilmiş.</p>}
              {duplicates!.likely.map((e) => (
                <p key={e.id}>
                  Aynı tarihli benzer sınav: <a className="underline" href={`/exams/${e.id}`}>{e.exam_name}</a> ({formatDate(e.exam_date)})
                </p>
              ))}
              <label className="flex items-center gap-2 text-foreground">
                <input type="checkbox" checked={allowDuplicate} onChange={(e) => setAllowDuplicate(e.target.checked)} />
                Farklı bir sınav olduğunu doğruluyorum, yine de yeni kayıt oluştur
              </label>
            </AlertDescription>
          </Alert>
        )}

        {!editing && !hasDuplicate && (duplicates?.pendingSameFile ?? 0) > 0 && (
          <Alert>
            <InfoIcon />
            <AlertTitle>Bu dosya onay bekleyen başka bir yüklemede de var</AlertTitle>
            <AlertDescription>
              Aynı PDF&apos;i ikinci kez yüklemiş olabilirsiniz. Bu kaydı tamamlarsanız diğer yüklemeyi iptal edin.
            </AlertDescription>
          </Alert>
        )}

        {/* Sınav bilgileri */}
        <Card>
          <CardHeader>
            <CardTitle>Sınav bilgileri</CardTitle>
            {!manual && (draft.student.name || draft.student.number) ? (
              <CardDescription>
                PDF&apos;deki öğrenci: {draft.student.name ?? "—"} · No {draft.student.number ?? "—"} · {draft.student.class_name ?? ""}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Sınav türü" htmlFor="exam_type" issue={issueAt("exam.exam_type")} tone={confidence["exam.exam_type"]}>
              <NativeSelect
                id="exam_type"
                value={draft.exam.exam_type ?? ""}
                aria-invalid={Boolean(issueAt("exam.exam_type")) || undefined}
                onChange={(e) => changeType(e.target.value as ExamType)}
                disabled={manual || editing}
              >
                <option value="" disabled>
                  Seçin
                </option>
                <option value="TYT">TYT</option>
                <option value="AYT">AYT</option>
              </NativeSelect>
            </Field>
            <Field label="Sınav adı" htmlFor="exam_name" issue={issueAt("exam.exam_name")} tone={confidence["exam.exam_name"]}>
              <Input
                id="exam_name"
                value={draft.exam.exam_name ?? ""}
                aria-invalid={Boolean(issueAt("exam.exam_name")) || undefined}
                onChange={(e) => setExam("exam_name", e.target.value)}
              />
            </Field>
            <Field label="Sınav tarihi" htmlFor="exam_date" issue={issueAt("exam.exam_date")} tone={confidence["exam.exam_date"]}>
              <Input
                id="exam_date"
                type="date"
                value={draft.exam.exam_date ?? ""}
                aria-invalid={Boolean(issueAt("exam.exam_date")) || undefined}
                onChange={(e) => setExam("exam_date", e.target.value || null)}
              />
            </Field>
            <Field label="Kitapçık" htmlFor="booklet">
              <Input id="booklet" value={draft.exam.booklet ?? ""} onChange={(e) => setExam("booklet", e.target.value || null)} />
            </Field>
          </CardContent>
        </Card>

        {/* Ders sonuçları */}
        <Card>
          <CardHeader>
            <CardTitle>Ders sonuçları</CardTitle>
            <CardDescription>
              {manual
                ? "Doğru ve yanlış sayılarını girin; boş, net ve grup toplamları otomatik hesaplanır."
                : "Sarı kenarlı hücreler PDF'de boştu ve D + Y + B = Soru kuralıyla türetildi. Net sütunu PDF'deki kaynak değerdir."}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Ders bazlı doğru, yanlış, boş ve net değerleri</caption>
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2 pr-2 font-medium">Ders</th>
                  {COUNT_FIELDS.map(([, l]) => (
                    <th key={l} scope="col" className="w-16 px-1 py-2 text-right font-medium">{l}</th>
                  ))}
                  <th scope="col" className="w-20 px-1 py-2 text-right font-medium">Net</th>
                  <th scope="col" className="w-20 px-1 py-2 text-right font-medium">D − Y/4</th>
                  {!manual && <th scope="col" className="w-16 px-1 py-2 text-right font-medium">Ort.</th>}
                </tr>
              </thead>
              <tbody>
                {draft.subjects.map((row, i) => {
                  const isGroup = row.is_group_total || (row.subject_code ? childrenOf(row.subject_code).length > 0 : false);
                  const autoRow = manual && isGroup;
                  const computed = computeNet(row.correct_count, row.incorrect_count);
                  const mismatch = !netsMatch(row.net, computed);
                  return (
                    <tr key={`${row.subject_code}-${i}`} className={cn("border-b last:border-0", isGroup && "bg-muted/40 font-medium")}>
                      <th scope="row" className={cn("py-1.5 pr-2 text-left font-normal", isGroup ? "font-semibold" : "pl-4")}>
                        {row.subject_code ? (
                          <span>
                            {subjectName(row.subject_code)}
                            {isGroup && row.subject_code && SUBJECT_BY_CODE.get(row.subject_code)?.parent === null ? (
                              <span className="ml-1 text-xs font-normal text-muted-foreground">(test toplamı)</span>
                            ) : null}
                          </span>
                        ) : (
                          <NativeSelect
                            aria-label={`"${row.source_subject_name}" için standart ders`}
                            aria-invalid
                            value=""
                            onChange={(e) => {
                              const def = SUBJECT_BY_CODE.get(e.target.value);
                              setSubject(i, { subject_code: e.target.value, parent_subject_code: def?.parent ?? null, is_group_total: def?.parent === null });
                            }}
                          >
                            <option value="">“{row.source_subject_name}” → ders seçin</option>
                            {subjectOptions.map((s) => (
                              <option key={s.code} value={s.code}>
                                {s.name}
                                {s.parent ? ` (${subjectName(s.parent)})` : ""}
                              </option>
                            ))}
                          </NativeSelect>
                        )}
                      </th>
                      {COUNT_FIELDS.map(([k, l]) => (
                        <td key={k} className="px-1 py-1.5">
                          <NumInput
                            integer
                            label={`${row.subject_code ? subjectName(row.subject_code) : "Ders"} ${l}`}
                            value={row[k]}
                            readOnly={autoRow || (manual && k === "blank_count")}
                            tone={toneFor(confidence[`subjects.${i}.${k}`])}
                            title={confidence[`subjects.${i}.${k}`] === "medium" ? "PDF'de boştu; türetildi" : undefined}
                            invalid={Boolean(issues.find((x) => x.level === "error" && x.path === `subjects.${i}.${k}`)) || (k === "question_count" && Boolean(issues.find((x) => x.level === "error" && x.path === `subjects.${i}.question_count`)))}
                            onChange={(v) => setSubject(i, { [k]: v })}
                          />
                        </td>
                      ))}
                      <td className="px-1 py-1.5">
                        <NumInput
                          label={`${row.subject_code ? subjectName(row.subject_code) : "Ders"} net`}
                          value={row.net}
                          readOnly={manual}
                          invalid={mismatch}
                          title={mismatch ? "PDF neti hesaplanan değerden farklı" : undefined}
                          onChange={(v) => setSubject(i, { net: v })}
                        />
                      </td>
                      <td className={cn("px-1 py-1.5 text-right tabular-nums text-muted-foreground", mismatch && "font-semibold text-destructive")}>
                        {formatNet(computed)}
                        {mismatch ? <span className="sr-only"> (PDF netiyle uyuşmuyor)</span> : null}
                      </td>
                      {!manual && <td className="px-1 py-1.5 text-right tabular-nums text-muted-foreground">{formatNet(row.reference_avg)}</td>}
                    </tr>
                  );
                })}
                <tr className="border-t-2 font-semibold">
                  <th scope="row" className="py-2 pr-2 text-left">Toplam</th>
                  {COUNT_FIELDS.map(([k, l]) => (
                    <td key={k} className="px-1 py-1.5">
                      <NumInput
                        integer
                        label={`Toplam ${l}`}
                        value={draft.exam[k]}
                        readOnly={manual}
                        invalid={Boolean(issues.find((x) => x.level === "error" && x.path === `exam.${k}`))}
                        onChange={(v) => setExam(k, v)}
                      />
                    </td>
                  ))}
                  <td className="px-1 py-1.5">
                    <NumInput label="Toplam net" value={draft.exam.total_net} readOnly={manual} onChange={(v) => setExam("total_net", v)} />
                  </td>
                  <td className="px-1 py-1.5 text-right tabular-nums text-muted-foreground">
                    {formatNet(computeNet(draft.exam.correct_count, draft.exam.incorrect_count))}
                  </td>
                  {!manual && <td />}
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Puan ve sıralama */}
        <Card>
          <CardHeader>
            <CardTitle>Puan ve sıralamalar</CardTitle>
            <CardDescription>PDF&apos;de bulunmayan alanları boş bırakın; boş alanlar sıfır kabul edilmez.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Puan türü" htmlFor="score_type">
              <NativeSelect id="score_type" value={draft.exam.score_type ?? ""} onChange={(e) => setExam("score_type", e.target.value || null)}>
                <option value="">Belirtilmedi</option>
                {SCORE_TYPES.filter((t) => (draft.exam.exam_type === "AYT" ? t !== "TYT" : draft.exam.exam_type === "TYT" ? t === "TYT" : true)).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                {draft.exam.score_type && !(SCORE_TYPES as readonly string[]).includes(draft.exam.score_type) ? (
                  <option value={draft.exam.score_type}>{draft.exam.score_type} (geçersiz)</option>
                ) : null}
              </NativeSelect>
            </Field>
            <Field label="Puan" htmlFor="score">
              <NumInput label="Puan" value={draft.exam.score} onChange={(v) => setExam("score", v)} className="text-left" />
            </Field>
            {(
              [
                ["rank_general", "participants_general", "Genel"],
                ["rank_institution", "participants_institution", "Kurum"],
                ["rank_branch", "participants_branch", "Şube"],
                ["rank_class", "participants_class", "Sınıf"],
              ] as const
            ).map(([r, p, name]) => (
              <div key={r} className="space-y-1.5">
                <span className="text-sm font-medium">{name} sıralaması / katılımcı</span>
                <div className="flex items-center gap-1">
                  <NumInput integer label={`${name} sıralaması`} value={draft.exam[r]} invalid={Boolean(issueAt(`exam.${r}`))} onChange={(v) => setExam(r, v)} className="text-left" />
                  <span aria-hidden className="text-muted-foreground">/</span>
                  <NumInput integer label={`${name} katılımcı sayısı`} value={draft.exam[p]} invalid={Boolean(issueAt(`exam.${p}`))} onChange={(v) => setExam(p, v)} className="text-left" />
                </div>
              </div>
            ))}
            {draft.exam.osym_equivalent_ranks && Object.keys(draft.exam.osym_equivalent_ranks).length > 0 && (
              <div className="sm:col-span-2 lg:col-span-4">
                <p className="text-sm font-medium">ÖSYM eşdeğer sıralamaları (tahmini)</p>
                <p className="text-sm text-muted-foreground">
                  {Object.entries(draft.exam.osym_equivalent_ranks)
                    .map(([y, v]) => `${y}: ${formatInt(v)}`)
                    .join(" · ")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Konu analizi */}
        {editing ? null : draft.questions.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Konu analizi ({draft.questions.length} soru)</CardTitle>
              <CardDescription>Soru bazlı sonuçlar konu takibinin temelidir. Gerekirse sonucu düzeltebilirsiniz.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {[...questionsBySubject.entries()].map(([code, list]) => {
                const c = list.filter(({ q }) => q.outcome === "correct").length;
                const w = list.filter(({ q }) => q.outcome === "wrong").length;
                const b = list.length - c - w;
                const subjectIssue = issues.find((x) => x.message.includes("konu analizindeki") && x.message.startsWith(subjectName(code)));
                return (
                  <details key={code} className="rounded-lg border">
                    <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
                      <span className="font-medium">{subjectName(code)}</span>
                      <span className="flex items-center gap-2 tabular-nums text-muted-foreground">
                        {c}D · {w}Y · {b}B
                        {subjectIssue ? (
                          <AlertTriangleIcon className="size-4 text-amber-600" aria-label="Ders tablosuyla uyuşmuyor" />
                        ) : (
                          <CheckCircle2Icon className="size-4 text-emerald-600" aria-label="Ders tablosuyla tutarlı" />
                        )}
                      </span>
                    </summary>
                    <div className="overflow-x-auto border-t">
                      <table className="w-full min-w-[480px] text-sm">
                        <thead>
                          <tr className="text-left text-xs text-muted-foreground">
                            <th scope="col" className="w-10 px-3 py-1.5">No</th>
                            <th scope="col" className="py-1.5">Konu</th>
                            <th scope="col" className="w-12 py-1.5 text-center">Doğru cevap</th>
                            <th scope="col" className="w-12 py-1.5 text-center">Cevap</th>
                            <th scope="col" className="w-32 px-3 py-1.5">Sonuç</th>
                          </tr>
                        </thead>
                        <tbody>
                          {list.map(({ q, i }) => (
                            <tr key={i} className="border-t">
                              <td className="px-3 py-1 tabular-nums">{q.question_no}</td>
                              <td className="py-1">{q.topic_name ?? "—"}</td>
                              <td className="py-1 text-center">{q.correct_answer ?? "—"}</td>
                              <td className="py-1 text-center">{q.student_answer ?? "—"}</td>
                              <td className="px-3 py-1">
                                <NativeSelect
                                  aria-label={`${subjectName(code)} ${q.question_no}. soru sonucu`}
                                  value={q.outcome}
                                  onChange={(e) => setQuestion(i, e.target.value as QuestionRow["outcome"])}
                                >
                                  <option value="correct">Doğru</option>
                                  <option value="wrong">Yanlış</option>
                                  <option value="blank">Boş</option>
                                </NativeSelect>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                );
              })}
            </CardContent>
          </Card>
        ) : !manual ? (
          <Alert>
            <InfoIcon />
            <AlertDescription>
              Bu sınav raporunda konu bazlı sonuç bulunamadı. Şimdilik ders performansını takip edebilirsiniz.
            </AlertDescription>
          </Alert>
        ) : null}

        {/* Geçmiş sınavlar */}
        {!editing && draft.history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Rapordaki önceki sınavlar</CardTitle>
              <CardDescription>
                Seçilen satırlar yalnızca ders netleri ve sıralamayla “özet kayıt” olarak eklenir. O sınavın PDF&apos;ini
                sonradan yüklerseniz kayıt tamamlanır.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th scope="col" className="w-10 py-2"><span className="sr-only">Ekle</span></th>
                    <th scope="col" className="py-2">Tarih</th>
                    <th scope="col" className="py-2">Sınav</th>
                    <th scope="col" className="py-2 text-right">Net</th>
                    <th scope="col" className="py-2 text-right">Sıralama</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.history.map((h) => {
                    const existing = duplicates?.historyExisting[h.row_no];
                    const disabled = h.is_current || Boolean(existing);
                    return (
                      <tr key={h.row_no} className="border-b last:border-0">
                        <td className="py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`${h.exam_name} sınavını özet kayıt olarak ekle`}
                            disabled={disabled}
                            checked={!disabled && historyRows.includes(h.row_no)}
                            onChange={(e) =>
                              setHistoryRows((rows) => (e.target.checked ? [...rows, h.row_no] : rows.filter((r) => r !== h.row_no)))
                            }
                          />
                        </td>
                        <td className="py-1.5 tabular-nums">{formatDate(h.exam_date)}</td>
                        <td className="py-1.5">
                          {h.exam_name}{" "}
                          {h.is_current ? <Badge variant="secondary">Bu sınav</Badge> : existing ? <Badge variant="outline">Kayıtlı</Badge> : null}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">{formatNet(h.total_net)}</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {h.rank_general ? `${formatInt(h.rank_general)} / ${formatInt(h.participants_general)}` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {/* Özet ve kaydet */}
        <Card className="lg:sticky lg:bottom-4">
          <CardHeader>
            <CardTitle>{editing ? "Değişiklik özeti" : "Kaydetmeden önce"}</CardTitle>
            <CardDescription>
              {draft.exam.exam_type ?? "?"} · {draft.exam.exam_name || "adsız"} · {formatDate(draft.exam.exam_date)} · toplam net{" "}
              {formatNet(draft.exam.total_net)} · {draft.subjects.length} ders satırı · {draft.questions.length} soru
              {historyCount ? ` · ${historyCount} özet sınav` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <IssueList errors={errors} warnings={warnings} />
            {editing ? (
              <div className="space-y-1.5">
                <Label htmlFor="reason">Düzeltme nedeni (isteğe bağlı)</Label>
                <Textarea id="reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Örn. PDF'deki sıralama yanlış okunmuştu" />
              </div>
            ) : null}
            <div aria-live="polite">
              {serverState?.message ? (
                <p role="alert" className="text-sm text-destructive">
                  {serverState.message}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={pending || errors.length > 0 || needsConsent}>
                {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                {editing ? "Değişiklikleri kaydet" : upgrade ? "Özet kaydı tamamla" : "Sınavı kaydet"}
              </Button>
              {editing ? (
                <Link href={`/exams/${examId}`} className={buttonVariants({ variant: "outline" })}>
                  Vazgeç
                </Link>
              ) : (
                <form action={cancelImportAction.bind(null, importId!)}>
                  <Button type="submit" variant="outline" disabled={pending}>
                    İptal et
                  </Button>
                </form>
              )}
            </div>
            {needsConsent ? (
              <p className="text-xs text-muted-foreground">Kaydetmek için mükerrer kayıt uyarısını onaylayın.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {pdfUrl ? (
        <aside className="hidden lg:block" aria-label="PDF önizleme">
          <div className="sticky top-20 space-y-2">
            <a href={pdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline">
              {filename ?? "PDF"} <ExternalLinkIcon className="size-3.5" aria-hidden />
            </a>
            <iframe title="Yüklenen PDF" src={pdfUrl} className="h-[calc(100svh-8rem)] w-full rounded-lg border bg-background" />
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function toneFor(c: Confidence | undefined): "medium" | "low" | undefined {
  return c === "medium" || c === "low" ? c : undefined;
}

function groupQuestions(questions: QuestionRow[]) {
  const map = new Map<string, { q: QuestionRow; i: number }[]>();
  questions.forEach((q, i) => {
    const list = map.get(q.subject_code) ?? [];
    list.push({ q, i });
    map.set(q.subject_code, list);
  });
  return map;
}

function Field({
  label,
  htmlFor,
  issue,
  tone,
  children,
}: {
  label: string;
  htmlFor: string;
  issue?: Issue;
  tone?: Confidence;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {tone === "low" ? <span className="ml-1 text-xs font-normal text-orange-700 dark:text-orange-400">(PDF&apos;de bulunamadı)</span> : null}
      </Label>
      {children}
      {issue ? (
        <p className={cn("text-xs", issue.level === "error" ? "text-destructive" : "text-amber-700 dark:text-amber-400")}>{issue.message}</p>
      ) : null}
    </div>
  );
}

function IssueList({ errors, warnings }: { errors: Issue[]; warnings: Issue[] }) {
  if (!errors.length && !warnings.length) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
        <CheckCircle2Icon className="size-4" aria-hidden /> Tüm tutarlılık kontrolleri geçti.
      </p>
    );
  }
  return (
    <ul className="space-y-1 text-sm">
      {errors.map((e, i) => (
        <li key={`e${i}`} className="flex gap-1.5 text-destructive">
          <XCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="sr-only">Hata: </span>
            {e.message}
          </span>
        </li>
      ))}
      {warnings.map((w, i) => (
        <li key={`w${i}`} className="flex gap-1.5 text-amber-700 dark:text-amber-400">
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="sr-only">Uyarı: </span>
            {w.message}
          </span>
        </li>
      ))}
    </ul>
  );
}
