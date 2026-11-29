"use client";

import { useOptimistic, useTransition } from "react";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteTaskAction, setTaskDoneAction } from "@/lib/plan/actions";
import { cn } from "@/lib/utils";

export function TaskItem({
  id,
  title,
  subject,
  done,
  fromRecommendation,
}: {
  id: string;
  title: string;
  subject: string | null;
  done: boolean;
  fromRecommendation: boolean;
}) {
  const [pending, start] = useTransition();
  const [optimisticDone, setOptimisticDone] = useOptimistic(done);

  const toggle = (next: boolean) =>
    start(async () => {
      setOptimisticDone(next);
      await setTaskDoneAction(id, next);
      if (next) {
        toast.success(fromRecommendation ? "Görev tamamlandı; öneri de kapandı" : "Görev tamamlandı", {
          action: { label: "Geri al", onClick: () => start(() => setTaskDoneAction(id, false)) },
        });
      }
    });

  return (
    <li className={cn("flex items-center gap-3 py-2.5", pending && "opacity-70")}>
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={optimisticDone}
          onChange={(e) => toggle(e.target.checked)}
          className="size-5 shrink-0 accent-primary"
        />
        <span className="min-w-0">
          <span className={cn("block", optimisticDone && "text-muted-foreground line-through")}>{title}</span>
          {subject ? <span className="block text-xs text-muted-foreground">{subject}</span> : null}
        </span>
      </label>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`“${title}” görevini sil`}
        disabled={pending}
        onClick={() => start(() => deleteTaskAction(id))}
      >
        <Trash2Icon />
      </Button>
    </li>
  );
}
