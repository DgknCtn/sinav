"use client";

import { useActionState } from "react";
import { createProfile } from "@/lib/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/auth/auth-shell";
import { ScoreTypeField } from "./score-type-field";

export function SetupForm({ defaultYear }: { defaultYear: number }) {
  const [state, action, pending] = useActionState(createProfile, undefined);

  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="display_name">Öğrencinin görünen adı</Label>
        <Input id="display_name" name="display_name" required maxLength={80} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="exam_year">Hedef sınav yılı</Label>
        <Input id="exam_year" name="exam_year" inputMode="numeric" defaultValue={defaultYear} />
      </div>
      <ScoreTypeField />
      <div className="space-y-2">
        <Label htmlFor="institution_name">Kurum (isteğe bağlı)</Label>
        <Input id="institution_name" name="institution_name" maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="class_name">Sınıf / şube (isteğe bağlı)</Label>
        <Input id="class_name" name="class_name" maxLength={120} />
      </div>
      <FormMessage error={state?.error} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Profili oluştur"}
      </Button>
    </form>
  );
}
