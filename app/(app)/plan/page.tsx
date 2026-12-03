import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { AddTaskForm, FillFromRecommendations } from "@/components/plan/plan-controls";
import { TaskItem } from "@/components/plan/task-item";
import { ExamCalendar } from "@/components/plan/exam-calendar";
import { StudyLogSection } from "@/components/plan/study-log";
import { listStudyLogs } from "@/lib/study/service";
import { listCalendarFeeds, listPlannedExams } from "@/lib/calendar/service";
import { requireProfile } from "@/lib/auth/session";
import { subjectName, subjectsFor } from "@/lib/domain/subjects";
import { addDays, weekStart } from "@/lib/domain/yks-calendar";
import { todayInIstanbul } from "@/lib/parser/validate";
import { listWeekTasks } from "@/lib/plan/service";
import { listRecommendations } from "@/lib/topics/service";

export const metadata: Metadata = { title: "Haftalık Plan" };

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

function weekLabel(start: string) {
  const end = addDays(start, 6);
  const [sm, sd] = [Number(start.slice(5, 7)) - 1, Number(start.slice(8, 10))];
  const [em, ed] = [Number(end.slice(5, 7)) - 1, Number(end.slice(8, 10))];
  return sm === em ? `${sd}–${ed} ${MONTHS[em]}` : `${sd} ${MONTHS[sm]} – ${ed} ${MONTHS[em]}`;
}

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const sp = await searchParams;
  // Oturum kontrolü (connection) önce gelir; "bugün" istek anında hesaplanır
  const { supabase, profile } = await requireProfile();
  const today = todayInIstanbul();
  const thisWeek = weekStart(today);
  const raw = typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : thisWeek;
  const week = weekStart(raw);
  const ctx = { supabase, profileId: profile.id };
  const [tasks, recs, planned, feeds, studyLogs] = await Promise.all([
    listWeekTasks(ctx, week),
    listRecommendations(ctx),
    listPlannedExams(ctx, addDays(today, -30)),
    listCalendarFeeds(ctx),
    // Seri için haftadan biraz geriye
    listStudyLogs(ctx, addDays(week < thisWeek ? week : thisWeek, -60)),
  ]);
  const pendingRecs = recs.filter((r) => r.status === "pending").length;
  const done = tasks.filter((t) => t.status === "done").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const isPast = week < thisWeek;
  const subjects = (["TYT", "AYT"] as const).flatMap((t) =>
    subjectsFor(t).map((s) => ({ value: s.code, label: `${t} · ${s.name}${s.parent ? ` (${subjectName(s.parent)})` : ""}` })),
  );

  return (
    <>
      <PageHeader title="Haftalık Plan" description="Öncelikli konulardan haftalık çalışma listesi. Tamamladığın konular öneri listesinden de düşer." />

      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href={`/plan?week=${addDays(week, -7)}`} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Önceki hafta">
          <ChevronLeftIcon />
        </Link>
        <div className="text-center">
          <p className="font-semibold">{weekLabel(week)}</p>
          <p className="text-xs text-muted-foreground">
            {week === thisWeek ? "Bu hafta" : isPast ? "Geçmiş hafta" : "Gelecek hafta"}
            {week !== thisWeek ? (
              <>
                {" · "}
                <Link href="/plan" className="underline underline-offset-4">
                  bu haftaya dön
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <Link href={`/plan?week=${addDays(week, 7)}`} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label="Sonraki hafta">
          <ChevronRightIcon />
        </Link>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          tone="primary"
          icon={CalendarCheckIcon}
          title={isPast ? "Bu hafta için plan yok" : "Bu haftayı planla"}
          description={
            pendingRecs
              ? `Konu analizinden ${pendingRecs} bekleyen öneri var. En öncelikli olanlar tek dokunuşla göreve dönüşür; istersen kendi görevlerini de ekleyebilirsin.`
              : "Bekleyen konu önerisi yok. Kendi görevlerini ekleyebilir ya da yeni deneme ekledikçe önerilerden planlayabilirsin."
          }
          action={isPast ? undefined : <FillFromRecommendations week={week} disabled={!pendingRecs} />}
        >
          {isPast ? null : (
            <div className="mt-6 w-full max-w-xl text-left">
              <AddTaskForm week={week} subjects={subjects} />
            </div>
          )}
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card>
            <CardHeader>
              <CardTitle>Görevler</CardTitle>
              <CardDescription>
                {done}/{tasks.length} tamamlandı
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Haftalık ilerleme">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
              </div>
              <ul className="divide-y">
                {tasks.map((t) => (
                  <TaskItem
                    key={t.id}
                    id={t.id}
                    title={t.title}
                    subject={t.subject_code ? subjectName(t.subject_code) : null}
                    done={t.status === "done"}
                    fromRecommendation={Boolean(t.recommendation_id)}
                  />
                ))}
              </ul>
              {isPast ? null : <AddTaskForm week={week} subjects={subjects} />}
            </CardContent>
          </Card>
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Önerilerden ekle</CardTitle>
              <CardDescription>
                {pendingRecs ? `${pendingRecs} bekleyen öneri var; plan en fazla 6 öneri görevi içerir.` : "Bekleyen öneri yok."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {isPast ? null : <FillFromRecommendations week={week} disabled={!pendingRecs} />}
              <Link href="/analiz/konular" className="block text-sm text-muted-foreground underline-offset-4 hover:underline">
                Konu önerilerini incele →
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Çalışma günlüğü</CardTitle>
          <CardDescription>Günlük çalışma süresi ve çözülen sorular; haftalık özet bildirimine de eklenir.</CardDescription>
        </CardHeader>
        <CardContent>
          <StudyLogSection logs={studyLogs} week={week} today={today} subjects={subjects} />
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Deneme takvimi</CardTitle>
          <CardDescription>Yaklaşan denemeler. Sonuç kaydedilince aynı gün ve türdeki deneme &quot;girildi&quot; olarak işaretlenir.</CardDescription>
        </CardHeader>
        <CardContent>
          <ExamCalendar planned={planned} feeds={feeds} today={today} />
        </CardContent>
      </Card>
    </>
  );
}
