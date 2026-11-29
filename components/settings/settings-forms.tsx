"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScoreTypeField } from "@/components/app/score-type-field";
import { deleteAllDataAction, updateProfileAction } from "@/lib/account/actions";

export function ProfileForm({
  profile,
}: {
  profile: {
    display_name: string;
    exam_year: number | null;
    institution_name: string | null;
    class_name: string | null;
    default_score_type: string | null;
    yks_date: string | null;
  };
}) {
  const [state, action, pending] = useActionState(updateProfileAction, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="display_name">Görünen ad</Label>
        <Input id="display_name" name="display_name" required maxLength={80} defaultValue={profile.display_name} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exam_year">Hedef sınav yılı</Label>
        <Input id="exam_year" name="exam_year" inputMode="numeric" defaultValue={profile.exam_year ?? ""} />
      </div>
      <ScoreTypeField defaultValue={profile.default_score_type} />
      <div className="space-y-1.5">
        <Label htmlFor="yks_date">YKS tarihi</Label>
        <Input id="yks_date" name="yks_date" type="date" defaultValue={profile.yks_date ?? ""} aria-describedby="yks_date_hint" />
        <p id="yks_date_hint" className="text-xs text-muted-foreground">
          ÖSYM takvimi açıklanınca girin; boşsa geri sayım tahmini tarihle yapılır.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="institution_name">Kurum</Label>
        <Input id="institution_name" name="institution_name" maxLength={120} defaultValue={profile.institution_name ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="class_name">Sınıf / şube</Label>
        <Input id="class_name" name="class_name" maxLength={120} defaultValue={profile.class_name ?? ""} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Profili kaydet"}
        </Button>
        <div aria-live="polite">
          <FormMessage error={state?.error} message={state?.message} />
        </div>
      </div>
    </form>
  );
}

export function DeleteAllDataForm() {
  const [state, action, pending] = useActionState(deleteAllDataAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Onay için SİL yazın</Label>
        <Input id="confirm" name="confirm" autoComplete="off" className="max-w-40" />
      </div>
      <div aria-live="polite">
        <FormMessage error={state?.error} />
      </div>
      <Button type="submit" variant="destructive" disabled={pending}>
        {pending ? "Siliniyor…" : "Tüm verilerimi kalıcı olarak sil"}
      </Button>
    </form>
  );
}
