"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { BellIcon, BellOffIcon, SendIcon, Trash2Icon } from "lucide-react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/domain/numbers";
import { NOTIFY_EVENTS } from "@/lib/notify/events";
import { removeDeviceAction, saveNotificationPrefsAction } from "@/lib/notify/actions";

type DeviceState = "checking" | "unsupported" | "ios-install" | "dev" | "denied" | "off" | "on";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function detect(): Promise<DeviceState> {
  if (process.env.NODE_ENV !== "production") return "dev";
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return ios && !standalone ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Bu cihazda bildirimleri açma/kapatma ve deneme bildirimi. */
function ThisDevice() {
  const [state, setState] = useState<DeviceState>("checking");
  const [note, setNote] = useState<{ error?: string; message?: string }>({});
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    detect().then(setState, () => setState("unsupported"));
  }, []);

  const enable = () =>
    startTransition(async () => {
      setNote({});
      try {
        if ((await Notification.requestPermission()) !== "granted") {
          setState(Notification.permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID) }));
        const res = await fetch("/api/notifications/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sub.toJSON()),
        });
        if (!res.ok) throw new Error(String(res.status));
        setState("on");
        setNote({ message: "Bu cihazda bildirimler açıldı." });
      } catch {
        setNote({ error: "Bildirimler açılamadı. Lütfen tekrar deneyin." });
      }
    });

  const disable = () =>
    startTransition(async () => {
      setNote({});
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/notifications/subscriptions", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      setState("off");
      setNote({ message: "Bu cihazda bildirimler kapatıldı." });
    });

  const test = () =>
    startTransition(async () => {
      setNote({});
      const res = await fetch("/api/notifications/test", { method: "POST" }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as { sent?: number; message?: string } | null;
      if (res?.ok && body?.sent) setNote({ message: "Deneme bildirimi gönderildi; birkaç saniye içinde gelmeli." });
      else setNote({ error: body?.message ?? "Deneme bildirimi gönderilemedi." });
    });

  return (
    <div className="space-y-3">
      {state === "checking" ? <p className="text-sm text-muted-foreground">Bu cihaz kontrol ediliyor…</p> : null}
      {state === "dev" ? (
        <p className="text-sm text-muted-foreground">Bildirimler yalnızca yayındaki sürümde açılabilir.</p>
      ) : null}
      {state === "unsupported" ? (
        <p className="text-sm text-muted-foreground">Bu tarayıcı bildirimleri desteklemiyor. Android&apos;de Chrome, bilgisayarda Chrome/Edge/Firefox/Safari kullanın.</p>
      ) : null}
      {state === "ios-install" ? (
        <p className="text-sm text-pretty">
          iPhone/iPad&apos;de bildirim için önce uygulamayı ana ekrana ekleyin: Safari&apos;de <strong>Paylaş → Ana Ekrana Ekle</strong>,
          sonra uygulamayı ana ekrandaki simgeden açıp buraya dönün (iOS 16.4 ve sonrası).
        </p>
      ) : null}
      {state === "denied" ? (
        <p className="text-sm text-pretty">
          Bu cihazda bildirim izni reddedilmiş. Tarayıcının site ayarlarından Sınav Takip için bildirimlere izin verip sayfayı yenileyin.
        </p>
      ) : null}
      {state === "off" || state === "on" ? (
        <div className="flex flex-wrap gap-2">
          {state === "off" ? (
            <Button type="button" onClick={enable} disabled={pending || !VAPID}>
              <BellIcon aria-hidden /> Bu cihazda bildirimleri aç
            </Button>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={test} disabled={pending}>
                <SendIcon aria-hidden /> Deneme bildirimi gönder
              </Button>
              <Button type="button" variant="ghost" onClick={disable} disabled={pending}>
                <BellOffIcon aria-hidden /> Bu cihazda kapat
              </Button>
            </>
          )}
        </div>
      ) : null}
      <div aria-live="polite">
        <FormMessage error={note.error} message={note.message} />
      </div>
    </div>
  );
}

export type NotificationSettingsProps = {
  prefs: { events: Record<string, boolean>; quiet_start: string; quiet_end: string };
  devices: { id: string; device_label: string | null; created_at: string; last_success_at: string | null }[];
};

export function NotificationSettings({ prefs, devices }: NotificationSettingsProps) {
  const [state, action, pending] = useActionState(saveNotificationPrefsAction, undefined);
  const [removing, startRemove] = useTransition();
  return (
    <div className="space-y-6">
      <ThisDevice />

      {devices.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Bildirim alan cihazlar</h3>
          <ul className="divide-y rounded-lg border">
            {devices.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {d.device_label ?? "Cihaz"}
                  <span className="block text-xs text-muted-foreground">
                    Eklendi {formatDate(d.created_at)}
                    {d.last_success_at ? ` · son bildirim ${formatDate(d.last_success_at)}` : ""}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`${d.device_label ?? "Cihazı"} bildirimlerden çıkar`}
                  disabled={removing}
                  onClick={() => startRemove(() => removeDeviceAction(d.id))}
                >
                  <Trash2Icon aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form action={action} className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Hangi durumlarda bildirim gelsin?</legend>
          {NOTIFY_EVENTS.map((e) => (
            <label key={e.key} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                name={`event_${e.key}`}
                defaultChecked={prefs.events[e.key] !== false}
                className="size-5 accent-[var(--form-strong)]"
              />
              {e.label}
            </label>
          ))}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Sessiz saatler</legend>
          <p className="text-xs text-muted-foreground">Bu aralıkta gelen bildirimler sabah gönderilir (Türkiye saati).</p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quiet_start">Başlangıç</Label>
              <Input id="quiet_start" name="quiet_start" type="time" defaultValue={prefs.quiet_start} className="w-32" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiet_end">Bitiş</Label>
              <Input id="quiet_end" name="quiet_end" type="time" defaultValue={prefs.quiet_end} className="w-32" />
            </div>
          </div>
        </fieldset>
        <Button type="submit" variant="outline" disabled={pending}>
          Tercihleri kaydet
        </Button>
        <div aria-live="polite">
          <FormMessage error={state?.error} message={state?.message} />
        </div>
      </form>
    </div>
  );
}
