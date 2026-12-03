"use client";

import { useActionState, useState, useTransition } from "react";
import { PlusIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { FormState } from "@/lib/auth/actions";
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

type TaskFormProps = { week: string; subjects: { value: string; label: string }[] };

function TaskForm({ week, subjects, idPrefix, stacked, onAdded }: TaskFormProps & { idPrefix: string; stacked?: boolean; onAdded?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const next = await addTaskAction(week, prev, formData);
    if (!next?.error) onAdded?.();
    return next;
  }, undefined);
  return (
    <form action={action} className="space-y-2">
      <div className={stacked ? "grid gap-3" : "grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]"}>
        <label className={stacked ? "text-sm font-medium" : "sr-only"} htmlFor={`${idPrefix}-title`}>
          Görev
        </label>
        <Input id={`${idPrefix}-title`} name="title" placeholder="Örn. 40 paragraf sorusu çöz" maxLength={160} required />
        <label className={stacked ? "text-sm font-medium" : "sr-only"} htmlFor={`${idPrefix}-subject`}>
          Ders (isteğe bağlı)
        </label>
        <NativeSelect id={`${idPrefix}-subject`} name="subject_code" defaultValue="">
          <option value="">Ders seçilmedi</option>
          {subjects.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
        <Button type="submit" variant={stacked ? "default" : "outline"} size={stacked ? "lg" : "default"} disabled={pending}>
          <PlusIcon aria-hidden /> Ekle
        </Button>
      </div>
      <div aria-live="polite">
        <FormMessage error={state?.error} />
      </div>
    </form>
  );
}

/** Telefonda "Görev ekle" alttan açılan panelde; geniş ekranda form satır içinde. */
export function AddTaskForm({ week, subjects }: TaskFormProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="outline" className="w-full" />}>
            <PlusIcon aria-hidden /> Görev ekle
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <SheetHeader>
              <SheetTitle>Görev ekle</SheetTitle>
            </SheetHeader>
            <div className="px-4">
              <TaskForm week={week} subjects={subjects} idPrefix="task-m" stacked onAdded={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <div className="hidden md:block">
        <TaskForm week={week} subjects={subjects} idPrefix="task-d" />
      </div>
    </>
  );
}
