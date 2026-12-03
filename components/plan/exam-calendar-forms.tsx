"use client";

import { useActionState, useState, useTransition } from "react";
import { CalendarPlusIcon, CopyIcon, Trash2Icon } from "lucide-react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  addPlannedExamAction,
  createCalendarFeedAction,
  deletePlannedExamAction,
  revokeCalendarFeedAction,
} from "@/lib/calendar/actions";

export function AddPlannedExamForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(addPlannedExamAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[10rem_7rem_minmax(0,1fr)_7rem]">
        <div className="space-y-1.5">
          <Label htmlFor="pe-date">Tarih</Label>
          <Input id="pe-date" name="exam_date" type="date" min={today} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pe-type">Tür</Label>
          <NativeSelect id="pe-type" name="exam_type" defaultValue="TYT">
            <option value="TYT">TYT</option>
            <option value="AYT">AYT</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pe-name">Deneme adı</Label>
          <Input id="pe-name" name="name" placeholder="Örn. Özdebir TYT-3" maxLength={120} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pe-time">Saat (isteğe bağlı)</Label>
          <Input id="pe-time" name="start_time" type="time" />
        </div>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        <CalendarPlusIcon aria-hidden /> Takvime ekle
      </Button>
      <div aria-live="polite">
        <FormMessage error={state?.error} message={state?.message} />
      </div>
    </form>
  );
}

export function DeletePlannedExamButton({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`${name} denemesini takvimden çıkar`}
      disabled={pending}
      onClick={() => start(() => deletePlannedExamAction(id))}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}

export type FeedView = { id: string; label: string | null; created_at: string; last_fetched_at: string | null };

/** Telefon takvimine abonelik: her telefon için ayrı bağlantı; adres yalnızca oluşturulunca görünür. */
export function CalendarSubscribe({ feeds }: { feeds: FeedView[] }) {
  const [state, action, pending] = useActionState(createCalendarFeedAction, undefined);
  const [note, setNote] = useState<string>();
  const [revoking, startRevoke] = useTransition();
  const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

  return (
    <div className="space-y-4">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="feed-label">Hangi telefon? (isteğe bağlı)</Label>
          <Input id="feed-label" name="label" placeholder="Örn. Annemin telefonu" maxLength={60} className="w-56" />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          <CalendarPlusIcon aria-hidden /> Telefon takvimine ekle
        </Button>
      </form>

      {state?.webcal ? (
        <div className="space-y-3 rounded-lg border border-form-soft p-3 text-sm">
          <p className="font-medium">Bu telefonda açın ve aboneliği onaylayın:</p>
          <div className="flex flex-wrap gap-2">
            <a href={state.webcal} className={buttonVariants({ size: "sm" })}>
              iPhone / Mac Takvimi
            </a>
            <a href={state.google} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
              Google Takvim (Android)
            </a>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.https!);
                  setNote("Adres kopyalandı.");
                } catch {
                  setNote("Kopyalanamadı.");
                }
              }}
            >
              <CopyIcon aria-hidden /> Adresi kopyala
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Adres yalnızca şimdi gösterilir. Takvim birkaç saatte bir kendiliğinden güncellenir; deneme adı, türü ve tarihi dışında
            bilgi gönderilmez.
          </p>
        </div>
      ) : null}
      <div aria-live="polite">
        <FormMessage error={state?.error} message={note} />
      </div>

      {feeds.length ? (
        <ul className="divide-y rounded-lg border">
          {feeds.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                {f.label ?? "Telefon takvimi"}
                <span className="block text-xs text-muted-foreground">
                  {fmt(f.created_at)} tarihinde eklendi · {f.last_fetched_at ? `son güncelleme ${fmt(f.last_fetched_at)}` : "henüz güncellenmedi"}
                </span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive"
                disabled={revoking}
                aria-label={`${f.label ?? "Telefon takvimi"} aboneliğini kaldır`}
                onClick={() => startRevoke(() => revokeCalendarFeedAction(f.id))}
              >
                Kaldır
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
