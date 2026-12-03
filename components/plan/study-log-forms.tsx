"use client";

import { useActionState, useTransition } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { addStudyLogAction, deleteStudyLogAction } from "@/lib/study/actions";

export function AddStudyLogForm({ today, subjects }: { today: string; subjects: { value: string; label: string }[] }) {
  const [state, action, pending] = useActionState(addStudyLogAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_6rem_6rem_6rem]">
        <div className="space-y-1.5">
          <Label htmlFor="sl-date">Gün</Label>
          <Input id="sl-date" name="log_date" type="date" defaultValue={today} max={today} required />
        </div>
        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <Label htmlFor="sl-subject">Ders</Label>
          <NativeSelect id="sl-subject" name="subject_code" defaultValue="">
            <option value="">Genel / karışık</option>
            {subjects.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sl-minutes">Dakika</Label>
          <Input id="sl-minutes" name="minutes" inputMode="numeric" required placeholder="örn. 60" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sl-questions">Soru</Label>
          <Input id="sl-questions" name="questions" inputMode="numeric" placeholder="isteğe bağlı" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sl-correct">Doğru</Label>
          <Input id="sl-correct" name="correct" inputMode="numeric" placeholder="isteğe bağlı" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="sl-note">Not (isteğe bağlı)</Label>
        <Input id="sl-note" name="note" maxLength={200} placeholder="Örn. Problemler testi, 3 Yayınları" />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        <PlusIcon aria-hidden /> Kaydet
      </Button>
      <div aria-live="polite">
        <FormMessage error={state?.error} message={state?.message} />
      </div>
    </form>
  );
}

export function DeleteStudyLogButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={`${label} kaydını sil`} disabled={pending} onClick={() => start(() => deleteStudyLogAction(id))}>
      <Trash2Icon aria-hidden />
    </Button>
  );
}
