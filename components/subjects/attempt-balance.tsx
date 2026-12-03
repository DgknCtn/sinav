import { AlertTriangleIcon, CheckCircle2Icon, HourglassIcon, ShieldIcon } from "lucide-react";
import { Delta } from "@/components/common/status-text";
import { ATTEMPT_WINDOW, VERDICT_TEXT, type AttemptBalance as Balance } from "@/lib/analytics/attempts";
import { formatNet } from "@/lib/domain/numbers";
import { subjectName } from "@/lib/domain/subjects";
import { cn } from "@/lib/utils";

const VERDICT_ICON = { time: HourglassIcon, risky: AlertTriangleIcon, cautious: ShieldIcon, balanced: CheckCircle2Icon } as const;
const pct = (r: number) => `%${Math.round(r * 100)}`;
/** Oran farkı puan olarak (0,05 → 5) */
const points = (a: number, b: number) => Math.round((a - b) * 100);
const SUBJECT_ROWS = 6;

/** Boş ↔ yanlış dengesi: durum cümlesi, üç sayı ve ders kırılımı. */
export function AttemptBalanceView({ data }: { data: Balance }) {
  const v = VERDICT_TEXT[data.verdict];
  const Icon = VERDICT_ICON[data.verdict];
  const subjects = [...data.subjects].sort((a, b) => b.blankRate + b.wrongRate - (a.blankRate + a.wrongRate)).slice(0, SUBJECT_ROWS);
  return (
    <div className="space-y-5">
      <div className={cn("flex gap-3 rounded-lg border-l-4 bg-muted/40 p-3", data.verdict === "balanced" ? "border-success" : "border-form")}>
        <Icon className={cn("mt-0.5 size-5 shrink-0", data.verdict === "balanced" ? "text-success" : "text-form-strong")} aria-hidden />
        <div className="space-y-1">
          <p className="font-semibold">{v.title}</p>
          <p className="text-sm text-pretty text-muted-foreground">{v.detail}</p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Boş bırakılan</dt>
          <dd className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">{pct(data.recent.blankRate)}</span>
            {data.before ? (
              <Delta className="text-xs" value={points(data.recent.blankRate, data.before.blankRate)} digits={0} higherIsBetter={false} suffix=" puan" />
            ) : null}
          </dd>
          <dd className="text-xs text-muted-foreground">tüm soruların içinde</dd>
        </div>
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Yanlış işaretlenen</dt>
          <dd className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums">{pct(data.recent.wrongRate)}</span>
            {data.before ? (
              <Delta className="text-xs" value={points(data.recent.wrongRate, data.before.wrongRate)} digits={0} higherIsBetter={false} suffix=" puan" />
            ) : null}
          </dd>
          <dd className="text-xs text-muted-foreground">cevaplanan soruların içinde</dd>
        </div>
        <div className="space-y-1 border-t-[1.5px] border-form pt-2">
          <dt className="text-xs text-muted-foreground">Yanlışların götürdüğü</dt>
          <dd className="font-mono text-2xl font-bold tabular-nums">{formatNet(data.recent.netLost)}</dd>
          <dd className="text-xs text-muted-foreground">net, deneme başına (4 yanlış = 1 doğru)</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        Son {Math.min(ATTEMPT_WINDOW, data.points.length)} deneme
        {data.before ? `; değişim önceki ${ATTEMPT_WINDOW} denemeye göre` : ""}.
      </p>

      {subjects.length ? (
        <div className="overflow-x-auto md:max-w-md">
          <table className="w-full text-sm">
            <caption className="pb-2 text-left text-sm font-semibold">Derslere göre</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 font-medium">Ders</th>
                <th scope="col" className="py-2 text-right font-medium">Boş</th>
                <th scope="col" className="py-2 text-right font-medium">Yanlış</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.code} className="border-b last:border-0">
                  <th scope="row" className="py-1.5 text-left font-normal">{subjectName(s.code)}</th>
                  <td className={cn("py-1.5 text-right tabular-nums", s.blankRate >= 0.25 && "font-bold text-form-strong")}>{pct(s.blankRate)}</td>
                  <td className={cn("py-1.5 text-right tabular-nums", s.wrongRate >= 0.3 && "font-bold text-form-strong")}>{pct(s.wrongRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pt-2 text-xs text-muted-foreground">Kalın: boş %25 ya da yanlış %30 ve üstü.</p>
        </div>
      ) : null}
    </div>
  );
}
