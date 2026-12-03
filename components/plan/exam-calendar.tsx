import Link from "next/link";
import { CheckCircle2Icon, ClockIcon } from "lucide-react";
import type { PlannedExam } from "@/lib/calendar/service";
import { formatNet } from "@/lib/domain/numbers";
import { daysBetween } from "@/lib/domain/yks-calendar";
import { AddPlannedExamForm, CalendarSubscribe, DeletePlannedExamButton, type FeedView } from "./exam-calendar-forms";

/** "12 Aralık Cumartesi" */
export function longDate(iso: string) {
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

function untilText(days: number) {
  if (days === 0) return "bugün";
  if (days === 1) return "yarın";
  return `${days} gün kaldı`;
}

/** Plan sayfası: yaklaşan denemeler, son 30 günde girilenler ve telefon takvimi aboneliği. */
export function ExamCalendar({ planned, feeds, today }: { planned: PlannedExam[]; feeds: FeedView[]; today: string }) {
  const upcoming = planned.filter((p) => p.exam_date >= today);
  const past = planned.filter((p) => p.exam_date < today).reverse();
  return (
    <div className="space-y-6">
      {upcoming.length ? (
        <ul className="divide-y rounded-lg border">
          {upcoming.map((p) => {
            const days = daysBetween(today, p.exam_date);
            return (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <span className="w-10 shrink-0 font-mono text-sm font-bold">{p.exam_type}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {longDate(p.exam_date)}
                    {p.start_time ? ` · ${p.start_time.slice(0, 5)}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-form-strong">{untilText(days)}</span>
                <DeletePlannedExamButton id={p.id} name={p.name} />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Yaklaşan deneme yok. Kurumun deneme takvimindeki tarihleri ekleyin.</p>
      )}

      <AddPlannedExamForm today={today} />

      {past.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Son 30 gün</h3>
          <ul className="divide-y rounded-lg border">
            {past.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-10 shrink-0 font-mono font-bold">{p.exam_type}</span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.exam_id ? (
                  <Link href={`/exams/${p.exam_id}`} className="flex items-center gap-1 font-medium text-success underline-offset-4 hover:underline">
                    <CheckCircle2Icon className="size-4" aria-hidden /> {p.exams?.total_net != null ? `${formatNet(p.exams.total_net)} net` : "Girildi"}
                  </Link>
                ) : (
                  <Link href="/import" className="flex items-center gap-1 text-muted-foreground underline-offset-4 hover:underline">
                    <ClockIcon className="size-4" aria-hidden /> Sonuç bekleniyor
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-2 border-t pt-4">
        <h3 className="text-sm font-semibold">Telefon takvimi</h3>
        <p className="text-sm text-muted-foreground">
          Denemeler ve YKS tarihi telefonun takvim uygulamasına eklenir, bir önceki akşam hatırlatılır. Her aile üyesi kendi
          telefonu için ayrı ekleyebilir.
        </p>
        <CalendarSubscribe feeds={feeds} />
      </div>
    </div>
  );
}
