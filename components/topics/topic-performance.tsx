import type { TopicCell, TopicRowStats } from "@/lib/analytics/topics";
import { formatDate } from "@/lib/domain/numbers";
import { subjectName } from "@/lib/domain/subjects";

/** Doğruluk oranı için tek tonlu (mavi) sıralı ölçek; metin her zaman koyu mürekkep. */
const STEPS = ["#cde2fb", "#b7d3f6", "#9ec5f4", "#86b6ef", "#6da7ec"];
function cellStyle(c: TopicCell) {
  const ratio = c.correct / c.questions;
  return { background: STEPS[Math.min(STEPS.length - 1, Math.floor(ratio * STEPS.length))], color: "#0b0b0b" };
}

type ExamCol = { id: string; date: string; name: string };

/** Masaüstünde konu × sınav tablosu, mobilde konu kartları. Aynı veri iki biçimde. */
export function TopicPerformance({ rows, exams }: { rows: TopicRowStats[]; exams: ExamCol[] }) {
  return (
    <>
      <ul className="divide-y md:hidden" aria-label="Konu performansı">
        {rows.map((r) => (
          <li key={r.topic_id} className="space-y-2 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{subjectName(r.subject_code)}</p>
              </div>
              <p className="shrink-0 text-lg font-semibold tabular-nums">%{Math.round(r.accuracy)}</p>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="h-full rounded-full bg-primary" style={{ width: `${r.accuracy}%` }} />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span className="tabular-nums">
                {r.questions} soru · {r.correct}D {r.wrong}Y {r.blank}B
              </span>
              <span className="flex gap-1" aria-label="Son denemelerdeki doğruluk">
                {exams.map((e) => {
                  const c = r.byExam[e.id];
                  return c ? (
                    <span
                      key={e.id}
                      className="size-3.5 rounded-sm"
                      style={{ background: cellStyle(c).background }}
                      title={`${e.name}: ${c.correct}/${c.questions}`}
                    />
                  ) : (
                    <span key={e.id} className="size-3.5 rounded-sm border border-dashed" title={`${e.name}: soru yok`} />
                  );
                })}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="relative hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Konu bazlı doğru, yanlış, boş ve sınavlara göre dağılım</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="sticky left-0 bg-card py-2 pr-2 font-medium">Konu</th>
                <th scope="col" className="py-2 font-medium">Ders</th>
                <th scope="col" className="py-2 text-right font-medium">Soru</th>
                <th scope="col" className="py-2 text-right font-medium">D / Y / B</th>
                <th scope="col" className="py-2 text-right font-medium">Doğruluk</th>
                {exams.map((e) => (
                  <th key={e.id} scope="col" className="px-1 py-2 text-center font-medium" title={e.name}>
                    {formatDate(e.date).slice(0, 5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.topic_id} className="border-b last:border-0 hover:bg-muted/40">
                  <th scope="row" className="sticky left-0 bg-card py-1.5 pr-2 text-left font-normal">{r.name}</th>
                  <td className="py-1.5 pr-2 text-muted-foreground">{subjectName(r.subject_code)}</td>
                  <td className="py-1.5 text-right tabular-nums">{r.questions}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {r.correct} / {r.wrong} / {r.blank}
                  </td>
                  <td className="py-1.5 text-right font-medium tabular-nums">%{Math.round(r.accuracy)}</td>
                  {exams.map((e) => {
                    const c = r.byExam[e.id];
                    return (
                      <td key={e.id} className="px-1 py-1">
                        {c ? (
                          <span
                            className="block rounded px-1 py-0.5 text-center text-xs tabular-nums"
                            style={cellStyle(c)}
                            title={`${e.name}: ${c.correct} doğru, ${c.wrong} yanlış, ${c.blank} boş`}
                          >
                            {c.correct}/{c.questions}
                          </span>
                        ) : (
                          <span className="block text-center text-xs text-muted-foreground" aria-label="Bu sınavda soru yok">
                            ·
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
