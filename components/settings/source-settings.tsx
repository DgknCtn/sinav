"use client";

import { useActionState, useTransition } from "react";
import { CheckCircle2Icon, Link2OffIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { connectSourceAction, disconnectSourceAction, syncNowAction } from "@/lib/sources/actions";

export type SourceConnectionView = {
  id: string;
  tenancy: string;
  username_hint: string;
  status: "active" | "auth_failed" | "error";
  last_run_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_found: number | null;
};

/** "03.12.2026 23.02" (Türkiye saati) */
const dateTime = (iso: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}.${parts.minute}`;
};

type ConnectState = Awaited<ReturnType<typeof connectSourceAction>>;

function ConnectForm({
  connection,
  state,
  action,
  pending,
}: {
  connection: SourceConnectionView | null;
  state: ConnectState;
  action: (formData: FormData) => void;
  pending: boolean;
}) {
  return (
    <form action={action} className="space-y-3" autoComplete="off">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="src-tenancy">Kurum kodu</Label>
          <Input id="src-tenancy" name="tenancy" defaultValue={connection?.tenancy ?? "ebkurs"} aria-describedby="src-tenancy-hint" />
          <p id="src-tenancy-hint" className="text-xs text-muted-foreground">
            Portal adresinin başı: <span className="font-mono">ebkurs</span>.sinavza.com
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="src-username">Öğrenci kullanıcı adı</Label>
          <Input id="src-username" name="username" autoComplete="off" inputMode="numeric" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="src-password">Parola</Label>
          <Input id="src-password" name="password" type="password" autoComplete="new-password" required />
        </div>
      </div>
      <Button type="submit" disabled={pending}>
        {connection ? "Bilgileri güncelle" : "Bağlan"}
      </Button>
      {/* Bağlıyken mesaj kartın altında gösterilir */}
      {connection ? null : (
        <div aria-live="polite">
          <FormMessage error={state?.error} message={state?.message} />
        </div>
      )}
    </form>
  );
}

/** Kurum portalından (Sinavza/Edesis) otomatik sonuç çekme ayarları. */
export function SourceSettings({ connection }: { connection: SourceConnectionView | null }) {
  // Bağlanınca kart "Bağlı" görünümüne geçer; sonuç mesajı kaybolmasın diye durum burada tutulur
  const [connectState, connectAction, connecting] = useActionState(connectSourceAction, undefined);
  const [syncState, syncAction, syncing] = useActionState(syncNowAction, undefined);
  const [removing, startRemove] = useTransition();
  const form = <ConnectForm connection={connection} state={connectState} action={connectAction} pending={connecting} />;

  if (!connection) return form;

  const ok = connection.status === "active";
  return (
    <div className="space-y-5">
      <div className="flex gap-3 rounded-lg border p-3">
        {ok ? (
          <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
        ) : (
          <TriangleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        )}
        <div className="space-y-1 text-sm">
          <p className="font-semibold">
            {ok ? "Bağlı" : connection.status === "auth_failed" ? "Giriş kabul edilmedi, otomatik çekme durdu" : "Son kontrolde sorun oldu"}
          </p>
          <p className="text-muted-foreground">
            {connection.tenancy}.sinavza.com · <span className="font-mono">{connection.username_hint}</span>
          </p>
          <p className="text-muted-foreground">
            {connection.last_run_at ? `Son kontrol ${dateTime(connection.last_run_at)}` : "Henüz kontrol edilmedi"}
            {connection.last_found ? ` · ${connection.last_found} yeni sonuç alındı` : ""}
          </p>
          {connection.last_error ? <p className="text-destructive">{connection.last_error}</p> : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <form action={syncAction}>
          <Button type="submit" variant="outline" disabled={syncing || connection.status === "auth_failed"}>
            <RefreshCwIcon aria-hidden className={syncing ? "animate-spin motion-reduce:animate-none" : undefined} /> Şimdi kontrol et
          </Button>
        </form>
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          disabled={removing}
          onClick={() => startRemove(() => disconnectSourceAction(connection.id))}
        >
          <Link2OffIcon aria-hidden /> Bağlantıyı kaldır
        </Button>
      </div>
      <div aria-live="polite">
        <FormMessage error={syncState?.error ?? connectState?.error} message={syncState?.message ?? connectState?.message} />
      </div>

      <details className="rounded-lg border px-3 py-2 text-sm" open={connection.status === "auth_failed"}>
        <summary className="flex min-h-9 cursor-pointer items-center font-medium">Bilgileri güncelle</summary>
        <div className="pt-3">
          {form}
        </div>
      </details>
    </div>
  );
}
