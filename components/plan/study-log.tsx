import { formatMinutes, shortMinutes, studyStreak, weekStudy, type StudyLog } from "@/lib/analytics/study-log";
import { subjectName } from "@/lib/domain/subjects";
import { AddStudyLogForm, DeleteStudyLogButton } from "./study-log-forms";

const DAY = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/** Plan sayfası: haftanın çalışma özeti, günlük çubuklar, ders dağılımı, ekleme ve kayıtlar. */
export function StudyLogSection({
  logs,
  week,
  today,
  subjects,
}: {
  logs: StudyLog[];
  week: string;
  today: string;
  subjects: { value: string; label: string }[];
}) {
  const w = weekStudy(logs, week);
  const streak = studyStreak(logs, today);
  const max = Math.max(60, ...w.days.map((d) => d.minutes));
  const entries = logs.filter((l) => l.log_date >= week && l.log_date <= w.days[6].date);
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Bu hafta", w.minutes ? formatMinutes(w.minutes) : "—"],
          ["Çözülen soru", w.questions ? String(w.questions) : "—"],
          ["Doğru oranı", w.accuracy != null ? `%${Math.round(w.accuracy * 100)}` : "—"],
          ["Seri", streak ? `${streak} gün` : "—"],
        ].map(([label, value]) => (
          <div key={label} className="space-y-1 border-t-[1.5px] border-form pt-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <figure className="space-y-2">
        <ol className="grid h-28 grid-cols-7 items-end gap-1.5" aria-label="Günlük çalışma süresi">
          {w.days.map((d, i) => (
            <li key={d.date} className="flex h-full flex-col items-center justify-end gap-1">
              <span className="text-[0.6875rem] text-muted-foreground tabular-nums">{d.minutes ? shortMinutes(d.minutes) : ""}</span>
              <span
                className={d.date === today ? "w-full rounded-t-sm bg-form" : "w-full rounded-t-sm bg-chart-ink"}
                style={{ height: `${Math.max(d.minutes ? 4 : 1, (d.minutes / max) * 72)}px`, opacity: d.minutes ? 1 : 0.15 }}
                aria-hidden
              />
              <span className="text-xs text-muted-foreground">{DAY[i]}</span>
              <span className="sr-only">
                {DAY[i]}: {d.minutes ? formatMinutes(d.minutes) : "çalışma yok"}
              </span>
            </li>
          ))}
        </ol>
      </figure>

      {w.subjects.length ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Derslere göre süre">
          {w.subjects.map((s) => (
            <li key={s.code ?? "genel"}>
              <span className="font-medium">{s.code ? subjectName(s.code) : "Genel"}</span>{" "}
              <span className="text-muted-foreground">
                {formatMinutes(s.minutes)}
                {s.questions ? ` · ${s.questions} soru` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <AddStudyLogForm today={today} subjects={subjects} />

      {entries.length ? (
        <ul className="divide-y rounded-lg border">
          {entries.map((l) => {
            const label = `${l.subject_code ? subjectName(l.subject_code) : "Genel"} ${formatMinutes(l.minutes)}`;
            return (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums">
                  {l.log_date.slice(8, 10)}.{l.log_date.slice(5, 7)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.subject_code ? subjectName(l.subject_code) : "Genel"}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {formatMinutes(l.minutes)}
                    {l.questions != null ? ` · ${l.questions} soru` : ""}
                    {l.correct != null ? ` · ${l.correct} doğru` : ""}
                    {l.note ? ` · ${l.note}` : ""}
                  </span>
                </span>
                <DeleteStudyLogButton id={l.id} label={label} />
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
