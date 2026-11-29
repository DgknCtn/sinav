"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { saveSubjectTargetAction } from "@/lib/targets/actions";

/** Ders hedefi ekleme/güncelleme: aynı ders yeniden seçilirse mevcut hedef güncellenir. */
export function SubjectTargetForm({ subjects }: { subjects: { value: string; label: string; max: number }[] }) {
  const [state, action, pending] = useActionState(saveSubjectTargetAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="st-subject">Ders</Label>
          <NativeSelect id="st-subject" name="subject_code" required defaultValue="">
            <option value="" disabled>
              Ders seçin
            </option>
            {subjects.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label} (en fazla {s.max})
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-net">Hedef net</Label>
          <Input id="st-net" name="target_net" inputMode="decimal" placeholder="30" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="st-due">Hedef tarihi</Label>
          <Input id="st-due" name="due_date" type="date" />
        </div>
        <Button type="submit" disabled={pending}>
          Kaydet
        </Button>
      </div>
      <div aria-live="polite">
        <FormMessage error={state?.error} message={state?.message} />
      </div>
    </form>
  );
}
