"use client";

import { useTransition } from "react";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ClockIcon, EllipsisVerticalIcon, RotateCcwIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AddToPlanButton } from "@/components/plan/add-to-plan-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { changeRecommendationPriorityAction, setRecommendationStatusAction } from "@/lib/topics/actions";
import { cn } from "@/lib/utils";

const TYPE_LABEL = { review: "Konu tekrarı", practice: "Soru pratiği", analysis: "Analiz" } as const;

export type RecommendationView = {
  id: string;
  topic: string;
  subject: string;
  type: keyof typeof TYPE_LABEL;
  reason: string;
  priority: number;
  status: "pending" | "completed" | "postponed";
  /** Bu haftanın planında mı */
  inPlan?: boolean;
};

/** Bekleyen öneri: ana eylem "Tamamlandı"; geri alma bildirimden yapılır. */
export function RecommendationItem({ rec, rank }: { rec: RecommendationView; rank: number }) {
  const [pending, start] = useTransition();

  const setStatus = (status: "completed" | "postponed") =>
    start(async () => {
      await setRecommendationStatusAction(rec.id, status);
      toast.success(status === "completed" ? `“${rec.topic}” tamamlandı` : `“${rec.topic}” ertelendi`, {
        action: {
          label: "Geri al",
          onClick: () => start(() => setRecommendationStatusAction(rec.id, "pending")),
        },
      });
    });
  const nudge = (delta: number) =>
    start(async () => {
      await changeRecommendationPriorityAction(rec.id, rec.priority + delta);
      toast(delta > 0 ? "Öncelik artırıldı" : "Öncelik azaltıldı");
    });

  return (
    <li className={cn("flex gap-3 py-4 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground tabular-nums">
        {rank}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-medium">{rec.topic}</p>
          <span className="text-sm text-muted-foreground">{rec.subject}</span>
          <Badge variant="outline">{TYPE_LABEL[rec.type]}</Badge>
        </div>
        <p className="text-sm text-pretty text-muted-foreground">{rec.reason}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setStatus("completed")} disabled={pending}>
            <CheckIcon aria-hidden /> Tamamlandı
          </Button>
          <AddToPlanButton id={rec.id} topic={rec.topic} inPlan={rec.inPlan ?? false} />
          <Button size="sm" variant="outline" onClick={() => setStatus("postponed")} disabled={pending}>
            <ClockIcon aria-hidden /> Ertele
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button size="icon-sm" variant="ghost" aria-label={`${rec.topic} için diğer işlemler`} disabled={pending} />}
            >
              <EllipsisVerticalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem className="py-2" onClick={() => nudge(0.25)}>
                <ArrowUpIcon aria-hidden /> Önceliği artır
              </DropdownMenuItem>
              <DropdownMenuItem className="py-2" onClick={() => nudge(-0.25)}>
                <ArrowDownIcon aria-hidden /> Önceliği azalt
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </li>
  );
}

/** Ertelenen/tamamlanan öneriyi listeye geri alır. */
export function RestoreButton({ id, topic }: { id: string; topic: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setRecommendationStatusAction(id, "pending");
          toast(`“${topic}” yeniden listede`);
        })
      }
    >
      <RotateCcwIcon aria-hidden /> Listeye geri al
    </Button>
  );
}
