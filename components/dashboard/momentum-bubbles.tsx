import type { Step } from "@/lib/analytics/momentum";
import { cn } from "@/lib/utils";

const STEP_TEXT: Record<Step, string> = { up: "artış", down: "düşüş", same: "aynı" };

/**
 * Son denemeler optik formun cevap yuvarlakları olarak: dolu = bir öncekinden iyi.
 * Renk tek başına anlam taşımasın diye her yuvarlakta ▲/▼/= işareti de var.
 */
export function MomentumBubbles({ steps }: { steps: Step[] }) {
  if (!steps.length) return null;
  const summary = steps.map((s) => STEP_TEXT[s]).join(", ");
  return (
    <span role="img" aria-label={`Son ${steps.length} deneme, eskiden yeniye: ${summary}`} className="inline-flex items-center gap-2">
      {steps.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "flex size-8 items-center justify-center rounded-full text-[0.6875rem] font-bold",
            s === "up" && "bg-primary text-primary-foreground",
            s === "down" && "border-2 border-form text-form-strong",
            s === "same" && "border-2 border-muted-foreground/50 text-muted-foreground",
          )}
        >
          {s === "up" ? "▲" : s === "down" ? "▼" : "="}
        </span>
      ))}
    </span>
  );
}
