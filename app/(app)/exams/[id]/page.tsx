import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDownIcon, GitCompareIcon, PencilIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { SourceBadge } from "@/components/app/source-badge";
import { Delta, NotInPdf } from "@/components/common/status-text";
import { DigitBoxes } from "@/components/dashboard/digit-boxes";
import { DeleteExamDialog } from "@/components/exams/delete-exam-dialog";
import { OutcomeBadge, QuestionResults } from "@/components/exams/question-results";
import { percentile, previousComparable, subjectResult } from "@/lib/analytics/series";
import { isUuid } from "@/lib/auth/api";
import { requireProfile } from "@/lib/auth/session";
import { loadExamDetail, loadExamsWithSubjects } from "@/lib/data/exams";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { childrenOf, subjectName, subjectsFor } from "@/lib/domain/subjects";
import { track } from "@/lib/telemetry";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/exams/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Sınav ayrıntısı" };
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("exams")
    .select("exam_name, exam_type")
    .eq("id", id)
    .eq("student_profile_id", profile.id)
    .maybeSingle();
  return { title: data ? `${data.exam_name} (${data.exam_type})` : "Sınav ayrıntısı" };
}

const REVISION_KIND: Record<string, string> = {
  import_correction: "İçe aktarma sırasında düzeltildi",
  edit: "Düzenlendi",
  upgrade_from_history: "Özet kayıt PDF ile tamamlandı",
};

export default async function ExamDetailPage({ params, searchParams }: PageProps<"/exams/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, profile } = await requireProfile();
  const detail = await loadExamDetail(supabase, profile.id, id);
  if (!detail) notFound();
  const { exam, questions, documents, revisions } = detail;
  track("exam_viewed", { type: exam.exam_type, source: exam.source_kind });

  const all = await loadExamsWithSubjects(supabase, profile.id);
  const prev = previousComparable(all, exam);
  const partial = exam.source_kind === "history_table";
  const rows = subjectsFor(exam.exam_type)
    .map((def) => ({ def, r: subjectResult(exam, def.code) }))
    .filter(({ r }) => r);

  const bySubject = new Map<string, typeof questions>();
  for (const q of questions) bySubject.set(q.subject_code, [...(bySubject.get(q.subject_code) ?? []), q]);

  return (
    <>
      <PageHeader
        title={exam.exam_name}
        description={`${exam.exam_type}, ${formatDate(exam.exam_date)}${exam.booklet ? `, kitapçık ${exam.booklet}` : ""}`}
        actions={
          <>
            <Link href={`/exams/${exam.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <PencilIcon aria-hidden /> Düzenle
            </Link>
            {prev ? (
              <Link href={`/exams/compare?pick=${prev.id}&pick=${exam.id}`} className={buttonVariants({ variant: "outline" })}>
                <GitCompareIcon aria-hidden /> Öncekiyle karşılaştır
              </Link>
            ) : null}
          </>
        }
      />

      {sp.saved || sp.updated ? (
        <p role="status" className="mb-4 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-foreground">
          {sp.saved ? "Sınav kaydedildi; grafikler ve öneriler güncellendi." : "Değişiklikler kaydedildi."}
        </p>
      ) : null}

      {partial ? (
        <p className="mb-6 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
          <SourceBadge kind={exam.source_kind} /> Bu kayıt başka bir raporun geçmiş tablosundan oluşturuldu; doğru, yanlış, boş ve
          konu bilgisi yok. Bu sınavın PDF&apos;ini yükleyerek tamamlayabilirsiniz.
        </p>
      ) : null}

      <div className="space-y-6">
        <section aria-label="Toplam sonuç" className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-[10px] border-[1.5px] border-foreground bg-card p-4">
          <div className="flex items-end gap-2">
            <DigitBoxes value={exam.total_net} label="net" />
            <span className="pb-1.5 text-sm text-muted-foreground">net</span>
          </div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 pb-1 text-sm">
            {prev && exam.total_net != null && prev.total_net != null ? (
              <div className="flex gap-1.5">
                <dt className="sr-only">Önceki denemeye göre</dt>
                <dd>
                  <Delta value={exam.total_net - prev.total_net} /> <span className="text-muted-foreground">önceki denemeye göre</span>
                </dd>
              </div>
            ) : null}
            {exam.correct_count != null ? (
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Doğru / yanlış / boş</dt>
                <dd className="font-semibold tabular-nums">
                  {exam.correct_count} / {exam.incorrect_count ?? "—"} / {exam.blank_count ?? "—"}
                </dd>
              </div>
            ) : null}
            {exam.score != null ? (
              <div className="flex gap-1.5">
                <dt className="text-muted-foreground">Puan{exam.score_type ? ` (${exam.score_type})` : ""}</dt>
                <dd className="font-semibold tabular-nums">{formatNet(exam.score)}</dd>
              </div>
            ) : null}
          </dl>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Ders bazlı sonuçlar</CardTitle>
            <CardDescription>
              {prev ? `Değişim, önceki karşılaştırılabilir sınava (${prev.exam_name}, ${formatDate(prev.exam_date)}) göredir.` : "Karşılaştırılabilir önceki sınav yok."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y md:hidden" aria-label="Ders bazlı sonuçlar">
              {rows.map(({ def, r }) => {
                const group = childrenOf(def.code).length > 0 || def.parent === null;
                const before = prev ? (subjectResult(prev, def.code)?.net ?? null) : null;
                return (
                  <li key={def.code} className={cn("flex items-center justify-between gap-3 py-2.5", !group && "pl-4")}>
                    <div className="min-w-0">
                      <p className={cn("truncate", group ? "font-semibold" : "text-sm")}>{def.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {r!.correct_count ?? "—"}D · {r!.incorrect_count ?? "—"}Y · {r!.blank_count ?? "—"}B
                        {r!.reference_avg != null ? ` · ort. ${formatNet(r!.reference_avg)}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("tabular-nums", group ? "text-lg font-semibold" : "font-medium")}>{formatNet(r!.net)}</p>
                      <Delta className="text-xs" value={r!.net != null && before != null ? r!.net - before : null} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Ders bazlı doğru, yanlış, boş ve net</caption>
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-2 font-medium">Ders</th>
                  <th scope="col" className="py-2 text-right font-medium">Soru</th>
                  <th scope="col" className="py-2 text-right font-medium">D</th>
                  <th scope="col" className="py-2 text-right font-medium">Y</th>
                  <th scope="col" className="py-2 text-right font-medium">B</th>
                  <th scope="col" className="py-2 text-right font-medium">Net</th>
                  <th scope="col" className="py-2 text-right font-medium">Ortalama</th>
                  <th scope="col" className="py-2 text-right font-medium">Önceki</th>
                  <th scope="col" className="py-2 text-right font-medium">Değişim</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ def, r }) => {
                  const group = childrenOf(def.code).length > 0 || def.parent === null;
                  const before = prev ? (subjectResult(prev, def.code)?.net ?? null) : null;
                  return (
                    <tr key={def.code} className={cn("border-b last:border-0", group && "bg-muted/40 font-medium")}>
                      <th scope="row" className={cn("py-1.5 text-left", group ? "font-semibold" : "pl-4 font-normal")}>{def.name}</th>
                      <td className="py-1.5 text-right tabular-nums">{r!.question_count ?? "—"}</td>
                      <td className="py-1.5 text-right tabular-nums">{r!.correct_count ?? "—"}</td>
                      <td className="py-1.5 text-right tabular-nums">{r!.incorrect_count ?? "—"}</td>
                      <td className="py-1.5 text-right tabular-nums">{r!.blank_count ?? "—"}</td>
                      <td className="py-1.5 text-right font-semibold tabular-nums">{formatNet(r!.net)}</td>
                      <td className="py-1.5 text-right tabular-nums text-muted-foreground">{formatNet(r!.reference_avg)}</td>
                      <td className="py-1.5 text-right tabular-nums text-muted-foreground">{formatNet(before)}</td>
                      <td className="py-1.5 text-right">
                        <Delta value={r!.net != null && before != null ? r!.net - before : null} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            {partial ? <p className="mt-2"><NotInPdf>Doğru/yanlış/boş bu özet kayıtta bulunmuyor.</NotInPdf></p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sıralamalar</CardTitle>
            <CardDescription>Küçük sıralama numarası daha iyidir. Yüzdelik, katılımcı sayısına göre dilimi gösterir.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Türkiye geneli", exam.rank_general, exam.participants_general],
                ["Kurum", exam.rank_institution, exam.participants_institution],
                ["Şube", exam.rank_branch, exam.participants_branch],
                ["Sınıf", exam.rank_class, exam.participants_class],
              ] as const
            ).map(([label, rank, total]) => (
              <div key={label} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                {rank != null ? (
                  <>
                    <p className="text-xl font-semibold tabular-nums">
                      {formatInt(rank)}
                      <span className="text-sm font-normal text-muted-foreground"> / {formatInt(total)}</span>
                    </p>
                    {percentile(rank, total) != null ? <p className="text-xs text-muted-foreground">İlk %{formatNet(percentile(rank, total))}</p> : null}
                  </>
                ) : (
                  <NotInPdf />
                )}
              </div>
            ))}
            {exam.osym_equivalent_ranks && Object.keys(exam.osym_equivalent_ranks).length > 0 ? (
              <div className="sm:col-span-2 lg:col-span-4">
                <p className="text-sm font-medium">ÖSYM eşdeğer sıralamaları</p>
                <p className="text-sm tabular-nums">
                  {Object.entries(exam.osym_equivalent_ranks)
                    .map(([y, v]) => `${y}: ${formatInt(v)}`)
                    .join(" · ")}
                </p>
                <p className="text-xs text-muted-foreground">
                  Yayının tahminidir; kesin yerleştirme sıralaması değildir. {exam.score_coefficient_note ?? ""}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Konu bazlı sonuçlar</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {questions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Bu sınav raporunda konu bazlı sonuç bulunamadı. Şimdilik ders performansını takip edebilirsiniz.
              </p>
            ) : (
              [...bySubject.entries()].map(([code, list]) => (
                <details key={code} className="rounded-lg border">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="font-medium">{subjectName(code)}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {list.filter((q) => q.outcome === "correct").length}D · {list.filter((q) => q.outcome === "wrong").length}Y ·{" "}
                      {list.filter((q) => q.outcome === "blank").length}B
                    </span>
                  </summary>
                  <div className="border-t">
                    <QuestionResults
                      caption={`${subjectName(code)} soru bazlı sonuçları`}
                      rows={list.map((q) => ({
                        key: q.id,
                        no: q.question_no,
                        topic: q.topics?.name ?? q.source_topic_label,
                        correct: q.correct_answer,
                        answer: q.student_answer,
                        outcome: <OutcomeBadge outcome={q.outcome} />,
                      }))}
                    />
                  </div>
                </details>
              ))
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Orijinal PDF</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {documents.length === 0 ? (
                <p className="text-muted-foreground">Bu kayda bağlı PDF yok.</p>
              ) : (
                <ul className="space-y-2">
                  {documents.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {d.original_filename}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({Math.round(d.file_size / 1024)} KB · {formatDate(d.uploaded_at.slice(0, 10))})
                        </span>
                      </span>
                      <a href={`/api/documents/${d.id}/download`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                        <FileDownIcon aria-hidden /> İndir
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>İçe aktarma ve düzeltme geçmişi</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <ul className="space-y-3">
                {revisions.map((r) => (
                  <li key={r.id}>
                    <p className="font-medium">
                      {REVISION_KIND[r.change_kind] ?? r.change_kind}{" "}
                      <span className="font-normal text-muted-foreground">· {new Date(r.created_at).toLocaleString("tr-TR")}</span>
                    </p>
                    {r.reason ? <p className="text-muted-foreground">{r.reason}</p> : null}
                    {r.changed_fields && Object.keys(r.changed_fields).length > 0 && r.change_kind !== "upgrade_from_history" ? (
                      <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                        {Object.entries(r.changed_fields)
                          .slice(0, 12)
                          .map(([k, v]) => (
                            <li key={k}>
                              {k}: {String(v?.from ?? "boş")} → {String(v?.to ?? "boş")}
                            </li>
                          ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
                <li>
                  <p className="font-medium">
                    Kayıt oluşturuldu <span className="font-normal text-muted-foreground">· {new Date(exam.created_at).toLocaleString("tr-TR")}</span>
                  </p>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>

        <section className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-medium">Sınavı sil</h2>
            <p className="text-sm text-muted-foreground">Kayıt ve sonuçları kalıcı olarak silinir; PDF&apos;in silinmesi ayrıca seçilir.</p>
          </div>
          <DeleteExamDialog examId={exam.id} examName={exam.exam_name} hasPdf={documents.length > 0} />
        </section>
      </div>
    </>
  );
}
