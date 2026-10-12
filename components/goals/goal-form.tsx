"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormMessage } from "@/components/auth/auth-shell";
import type { FormState } from "@/lib/auth/actions";
import { SCORE_TYPES } from "@/lib/domain/subjects";

type Defaults = {
  university_name?: string;
  program_name?: string;
  score_type?: string | null;
  target_rank?: number | null;
  exam_year?: number | null;
};

export function GoalForm({
  action,
  defaults = {},
  submitLabel,
  idPrefix,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults?: Defaults;
  submitLabel: string;
  idPrefix: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const id = (n: string) => idPrefix + "-" + n;
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor={id("uni")}>Üniversite</Label>
        <Input id={id("uni")} name="university_name" required maxLength={160} defaultValue={defaults.university_name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("prog")}>Bölüm / program</Label>
        <Input id={id("prog")} name="program_name" required maxLength={160} defaultValue={defaults.program_name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("type")}>Puan türü</Label>
        <NativeSelect id={id("type")} name="score_type" defaultValue={defaults.score_type ?? ""}>
          <option value="">Seçilmedi</option>
          {SCORE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("rank")}>Hedef sıralama (başarı sırası)</Label>
        <Input id={id("rank")} name="target_rank" inputMode="numeric" defaultValue={defaults.target_rank ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("year")}>Hedef yılı</Label>
        <Input id={id("year")} name="exam_year" inputMode="numeric" defaultValue={defaults.exam_year ?? ""} />
      </div>
      <div className="flex items-end gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : submitLabel}
        </Button>
        <div aria-live="polite">
          <FormMessage error={state?.error} message={state?.message} />
        </div>
      </div>
    </form>
  );
}
