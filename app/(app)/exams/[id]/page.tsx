import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckIcon, FileDownIcon, GitCompareIcon, MinusIcon, PencilIcon, XIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/app/page-header";
import { SourceBadge } from "@/components/app/source-badge";
import { StatCard } from "@/components/app/stat-card";
import { Delta, NotInPdf } from "@/components/common/status-text";
import { percentile, previousComparable, subjectResult } from "@/lib/analytics/series";
import { isUuid } from "@/lib/auth/api";
import { requireProfile } from "@/lib/auth/session";
import { loadExamDetail, loadExamsWithSubjects } from "@/lib/data/exams";
import { deleteExamAction } from "@/lib/exams/actions";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { childrenOf, subjectName, subjectsFor } from "@/lib/domain/subjects";
import { track } from "@/lib/telemetry";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sınav ayrıntısı" };

const OUTCOME = {
  correct: { label: "Doğru", Icon: CheckIcon, cls: "text-emerald-700 dark:text-emerald-400" },
  wrong: { label: "Yanlış", Icon: XIcon, cls: "text-red-700 dark:text-red-400" },
  blank: { label: "Boş", Icon: MinusIcon, cls: "text-muted-foreground" },
} as const;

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
        description={`${exam.exam_type} · ${formatDate(exam.exam_date)}${exam.booklet ? ` · Kitapçık ${exam.booklet}` : ""}`}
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
        <p role="status" className="mb-4 rounded-lg border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {sp.saved ? "Sınav kaydedildi; grafikler ve öneriler güncellendi." : "Değişiklikler kaydedildi."}
        </p>
      ) : null}

      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <SourceBadge kind={exam.source_kind} />
        {partial ? (
          <span className="text-muted-foreground">
            Bu kayıt başka bir raporun geçmiş tablosundan oluşturuldu; doğru/yanlış/boş ve konu bilgisi yok. Bu sınavın PDF&apos;ini
            yükleyerek tamamlayabilirsiniz.
          </span>
        ) : null}
      </div>

      <div className="space-y-6">
        <section aria-label="Toplam sonuçlar" className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <StatCard
            label="Toplam net"
            value={formatNet(exam.total_net)}
            footer={
              prev ? (
                <span className="flex flex-wrap items-center gap-1">
                  <Delta value={exam.total_net != null && prev.total_net != null ? exam.total_net - prev.total_net : null} />
                  <span className="text-muted-foreground">{prev.exam_name} sınavına göre</span>
                </span>
              ) : undefined
            }
          />
          <StatCard label="Doğru" value={exam.correct_count ?? "—"} />
          <StatCard label="Yanlış" value={exam.incorrect_count ?? "—"} />
          <StatCard label="Boş" value={exam.blank_count ?? "—"} />
          <StatCard label={`Puan${exam.score_type ? ` (${exam.score_type})` : ""}`} value={exam.score != null ? formatNet(exam.score) : "—"} />
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Ders bazlı sonuçlar</CardTitle>
            <CardDescription>
              {prev ? `Değişim, önceki karşılaştırılabilir sınava (${prev.exam_name}, ${formatDate(prev.exam_date)}) göredir.` : "Karşılaştırılabilir önceki sınav yok."}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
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
                  <summary className="flex cursor-pointer justify-between gap-2 px-3 py-2 text-sm">
                    <span className="font-medium">{subjectName(code)}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {list.filter((q) => q.outcome === "correct").length}D · {list.filter((q) => q.outcome === "wrong").length}Y ·{" "}
                      {list.filter((q) => q.outcome === "blank").length}B
                    </span>
                  </summary>
                  <div className="overflow-x-auto border-t">
                    <table className="w-full min-w-[480px] text-sm">
                      <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                          <th scope="col" className="w-10 px-3 py-1.5">No</th>
                          <th scope="col" className="py-1.5">Konu</th>
                          <th scope="col" className="w-20 py-1.5 text-center">Doğru cevap</th>
                          <th scope="col" className="w-16 py-1.5 text-center">Cevap</th>
                          <th scope="col" className="w-24 px-3 py-1.5">Sonuç</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.map((q) => {
                          const o = OUTCOME[q.outcome];
                          return (
                            <tr key={q.id} className="border-t">
                              <td className="px-3 py-1 tabular-nums">{q.question_no}</td>
                              <td className="py-1">{q.topics?.name ?? q.source_topic_label ?? "—"}</td>
                              <td className="py-1 text-center">{q.correct_answer ?? "—"}</td>
                              <td className="py-1 text-center">{q.student_answer ?? "—"}</td>
                              <td className={cn("px-3 py-1", o.cls)}>
                                <span className="inline-flex items-center gap-1">
                                  <o.Icon className="size-3.5" aria-hidden /> {o.label}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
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

        <details className="rounded-xl border border-destructive/30 bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium text-destructive">Sınavı sil</summary>
          <form action={deleteExamAction} className="mt-3 space-y-3 text-sm">
            <input type="hidden" name="examId" value={exam.id} />
            <p className="text-muted-foreground">
              Sınav kaydı, ders ve soru sonuçları kalıcı olarak silinir; grafikler ve öneriler yeniden hesaplanır. Bu işlem geri alınamaz.
            </p>
            {documents.length > 0 ? (
              <label className="flex items-center gap-2">
                <input type="checkbox" name="deletePdf" defaultChecked /> İlişkili PDF dosyasını da sil
              </label>
            ) : null}
            <Button type="submit" variant="destructive">
              Kalıcı olarak sil
            </Button>
          </form>
        </details>
      </div>
    </>
  );
}
