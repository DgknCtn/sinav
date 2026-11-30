import type { Metadata } from "next";
import Link from "next/link";
import { FileUpIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { FilterBar } from "@/components/app/filter-bar";
import { PageHeader } from "@/components/app/page-header";
import { SourceBadge } from "@/components/app/source-badge";
import { CompareForm } from "@/components/exams/compare-form";
import { parseFilters } from "@/lib/analytics/filters";
import { applyFilters, subjectResult } from "@/lib/analytics/series";
import { requireProfile } from "@/lib/auth/session";
import { loadExamsWithSubjects } from "@/lib/data/exams";
import { formatDate, formatInt, formatNet } from "@/lib/domain/numbers";
import { topLevelSubjects } from "@/lib/domain/subjects";
import { normalizeName } from "@/lib/domain/text";

export const metadata: Metadata = { title: "Sınavlarım" };

export default async function ExamsPage({ searchParams }: PageProps<"/exams">) {
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const { supabase, profile } = await requireProfile();
  const all = await loadExamsWithSubjects(supabase, profile.id);

  let exams = applyFilters(all, filters);
  if (filters.q) {
    const q = normalizeName(filters.q);
    exams = exams.filter((e) => e.exam_name_normalized.includes(q));
  }
  if (filters.ranked) exams = exams.filter((e) => e.rank_general != null);
  if (filters.source) exams = exams.filter((e) => e.source_kind === filters.source);
  exams = [...exams].sort((a, b) => b.exam_date.localeCompare(a.exam_date) || b.created_at.localeCompare(a.created_at));

  return (
    <>
      <PageHeader
        title="Sınavlarım"
        description="En yeniden en eskiye."
      />
      {sp.deleted ? (
        <p role="status" className="mb-4 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm">Sınav kaydı silindi.</p>
      ) : null}
      {all.length === 0 ? (
        <EmptyState
          icon={FileUpIcon}
          title="Henüz sınav yok"
          description="İlk Edesis PDF'ini yükleyerek sınav geçmişini oluşturun."
          action={<Link href="/import" className={buttonVariants()}>Yeni Sınav Ekle</Link>}
        />
      ) : (
        <>
          <FilterBar action="/exams" filters={filters} extra="exams" />
          <CompareForm>
            {exams.length === 0 ? (
              <p className="rounded-xl border bg-card py-10 text-center text-sm text-muted-foreground">Filtrelere uyan sınav yok.</p>
            ) : (
              <>
                {/* Mobil: kart listesi */}
                <ul className="space-y-2 md:hidden" aria-label="Sınav geçmişi">
                  {exams.map((e) => (
                    <li key={e.id} className="relative flex items-stretch overflow-hidden rounded-xl border bg-card">
                      <label className="flex w-12 shrink-0 cursor-pointer items-center justify-center border-r has-checked:bg-accent group-data-[selecting=false]/cmp:hidden">
                        <input
                          type="checkbox"
                          name="pick"
                          value={e.id}
                          className="size-5 accent-primary"
                          aria-label={`${e.exam_name} sınavını karşılaştırmaya ekle`}
                        />
                      </label>
                      <Link href={`/exams/${e.id}`} className="min-w-0 flex-1 space-y-1.5 p-3 active:bg-muted/60">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{e.exam_name}</p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatDate(e.exam_date)} · {e.exam_type}
                              {e.rank_general ? ` · ${formatInt(e.rank_general)}. sıra` : ""}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xl leading-6 font-semibold tabular-nums">{formatNet(e.total_net)}</p>
                            <p className="text-[0.6875rem] text-muted-foreground">net</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {topLevelSubjects(e.exam_type)
                            .map((s) => ({ s, net: subjectResult(e, s.code)?.net }))
                            .filter((x) => x.net != null)
                            .map(({ s, net }) => (
                              <span key={s.code} className="rounded-md bg-muted px-1.5 py-0.5 text-[0.6875rem] tabular-nums">
                                {s.shortName} {formatNet(net)}
                              </span>
                            ))}
                          {e.source_kind === "history_table" ? <SourceBadge kind={e.source_kind} /> : null}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>

                {/* Masaüstü: tablo */}
                <Card className="hidden md:flex">
                  <CardContent className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <caption className="sr-only">Sınav geçmişi</caption>
                      <thead>
                        <tr className="border-b text-left text-xs text-muted-foreground">
                          <th scope="col" className="w-10 py-2 group-data-[selecting=false]/cmp:hidden"><span className="sr-only">Karşılaştırma için seç</span></th>
                          <th scope="col" className="py-2 font-medium">Tarih</th>
                          <th scope="col" className="py-2 font-medium">Sınav</th>
                          <th scope="col" className="py-2 font-medium">Tür</th>
                          <th scope="col" className="py-2 text-right font-medium">Toplam net</th>
                          <th scope="col" className="py-2 pl-4 font-medium">Test netleri</th>
                          <th scope="col" className="py-2 text-right font-medium">Genel sıralama</th>
                          <th scope="col" className="py-2 pl-4 font-medium"><span className="sr-only">Not</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {exams.map((e) => (
                          <tr key={e.id} className="border-b last:border-0 hover:bg-muted/40 has-checked:bg-accent/60">
                            <td className="py-1 group-data-[selecting=false]/cmp:hidden">
                              <label className="flex size-9 cursor-pointer items-center justify-center">
                                <input
                                  type="checkbox"
                                  name="pick"
                                  value={e.id}
                                  className="size-4 accent-primary"
                                  aria-label={`${e.exam_name} sınavını karşılaştırmaya ekle`}
                                />
                              </label>
                            </td>
                            <td className="py-2 tabular-nums">{formatDate(e.exam_date)}</td>
                            <td className="py-2">
                              <Link href={`/exams/${e.id}`} className="font-medium underline-offset-4 hover:underline">
                                {e.exam_name}
                              </Link>
                            </td>
                            <td className="py-2">{e.exam_type}</td>
                            <td className="py-2 text-right font-semibold tabular-nums">{formatNet(e.total_net)}</td>
                            <td className="py-2 pl-4 text-xs text-muted-foreground">
                              {topLevelSubjects(e.exam_type)
                                .map((s) => `${s.shortName} ${formatNet(subjectResult(e, s.code)?.net)}`)
                                .join(" · ")}
                            </td>
                            <td className="py-2 text-right tabular-nums">
                              {e.rank_general ? (
                                <>
                                  {formatInt(e.rank_general)}
                                  <span className="text-xs text-muted-foreground"> / {formatInt(e.participants_general)}</span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="py-2 pl-4">
                              {e.source_kind === "history_table" ? <SourceBadge kind={e.source_kind} /> : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </>
            )}
          </CompareForm>
        </>
      )}
    </>
  );
}
