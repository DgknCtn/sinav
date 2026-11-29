import { CheckIcon, MinusIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const OUTCOME = {
  correct: { label: "Doğru", Icon: CheckIcon, cls: "text-success" },
  wrong: { label: "Yanlış", Icon: XIcon, cls: "text-destructive" },
  blank: { label: "Boş", Icon: MinusIcon, cls: "text-muted-foreground" },
} as const;

export type QuestionRowView = {
  key: string | number;
  no: number;
  topic: string | null;
  correct: string | null;
  answer: string | null;
  /** Salt okunur sonuç rozeti ya da düzenleme seçici */
  outcome: React.ReactNode;
};

/**
 * Soru bazlı sonuç tablosu (sınav ayrıntısı ve içe aktarma doğrulaması ortak).
 * Cevaplar tek sütunda toplanır; telefona yatay kaydırma olmadan sığar.
 */
export function QuestionResults({ rows, caption }: { rows: QuestionRowView[]; caption: string }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          <th scope="col" className="w-10 px-3 py-1.5 font-medium">No</th>
          <th scope="col" className="py-1.5 font-medium">Konu</th>
          <th scope="col" className="w-16 py-1.5 text-center font-medium">
            <span aria-hidden>Cevap</span>
            <span className="sr-only">Öğrenci cevabı / doğru cevap</span>
          </th>
          <th scope="col" className="w-28 px-3 py-1.5 font-medium">Sonuç</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t">
            <td className="px-3 py-1.5 tabular-nums">{r.no}</td>
            <td className="py-1.5 pr-2">{r.topic ?? "—"}</td>
            <td className="py-1.5 text-center text-xs tabular-nums">
              <span className="font-medium">{r.answer ?? "–"}</span>
              <span className="text-muted-foreground"> / {r.correct ?? "–"}</span>
            </td>
            <td className="px-3 py-1">{r.outcome}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function OutcomeBadge({ outcome }: { outcome: keyof typeof OUTCOME }) {
  const o = OUTCOME[outcome];
  return (
    <span className={cn("inline-flex items-center gap-1", o.cls)}>
      <o.Icon className="size-3.5" aria-hidden /> {o.label}
    </span>
  );
}
