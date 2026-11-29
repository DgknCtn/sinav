"use client";

import { useActionState, useTransition } from "react";
import { PlusIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { addTaskAction, fillWeekAction } from "@/lib/plan/actions";

export function FillFromRecommendations({ week, disabled }: { week: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending || disabled}
      onClick={() =>
        start(async () => {
          const { added } = await fillWeekAction(week);
          toast(added ? `${added} görev önerilerden eklendi` : "Eklenecek yeni öneri yok");
        })
      }
    >
      <SparklesIcon aria-hidden /> Önerilerden planla
    </Button>
  );
}

export function AddTaskForm({ week, subjects }: { week: string; subjects: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(addTaskAction.bind(null, week), undefined);
  return (
    <form action={action} className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
        <label className="sr-only" htmlFor="task-title">Görev</label>
        <Input id="task-title" name="title" placeholder="Örn. 40 paragraf sorusu çöz" maxLength={160} required />
        <label className="sr-only" htmlFor="task-subject">Ders (isteğe bağlı)</label>
        <NativeSelect id="task-subject" name="subject_code" defaultValue="">
          <option value="">Ders seçilmedi</option>
          {subjects.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline" disabled={pending}>
          <PlusIcon aria-hidden /> Ekle
        </Button>
      </div>
      <div aria-live="polite">
        <FormMessage error={state?.error} />
      </div>
    </form>
  );
}
