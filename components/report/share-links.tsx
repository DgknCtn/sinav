"use client";

import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { CopyIcon, Link2Icon, Share2Icon } from "lucide-react";
import { FormMessage } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { formatDate } from "@/lib/domain/numbers";
import { createShareAction, revokeShareAction } from "@/lib/share/actions";
import { DEFAULT_SHARE_DAYS, SHARE_DAYS } from "@/lib/share/token";

const noop = () => () => {};
/** Sistem paylaşım menüsü (WhatsApp vb.) var mı; sunucuda ve ilk çizimde false. */
const useCanShare = () => useSyncExternalStore(noop, () => "share" in navigator, () => false);

export type ShareItem = { id: string; created_at: string; expires_at: string; view_count: number };

/** Süreli salt okunur bağlantı: oluştur, kopyala/paylaş, iptal et. */
export function ShareLinks({ active }: { active: ShareItem[] }) {
  const [state, action, pending] = useActionState(createShareAction, undefined);
  const [note, setNote] = useState<string>();
  const [revoking, startRevoke] = useTransition();
  const canShare = useCanShare();

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNote("Bağlantı kopyalandı.");
    } catch {
      setNote("Kopyalanamadı; bağlantıyı seçip elle kopyalayın.");
    }
  };
  const share = async (url: string) => {
    try {
      await navigator.share({ title: "Sınav Takip raporu", text: "Deneme sonuçları ve gidişat", url });
    } catch {
      // Kullanıcı paylaşımı kapattı
    }
  };

  return (
    <div className="space-y-4">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="share-days">Geçerlilik</Label>
          <NativeSelect id="share-days" name="days" defaultValue={String(DEFAULT_SHARE_DAYS)} className="w-36">
            {SHARE_DAYS.map((d) => (
              <option key={d} value={d}>
                {d} gün
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          <Link2Icon aria-hidden /> Paylaşılabilir bağlantı oluştur
        </Button>
      </form>

      {state?.url ? (
        <div className="space-y-2 rounded-lg border border-form-soft p-3">
          <Label htmlFor="share-url">Bağlantı (yalnızca şimdi gösterilir)</Label>
          <Input id="share-url" readOnly value={state.url} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => copy(state.url!)}>
              <CopyIcon aria-hidden /> Kopyala
            </Button>
            {canShare ? (
              <Button type="button" size="sm" variant="outline" onClick={() => share(state.url!)}>
                <Share2Icon aria-hidden /> Paylaş
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      <div aria-live="polite">
        <FormMessage error={state?.error} message={note} />
      </div>

      {active.length ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Açık bağlantılar</h3>
          <ul className="divide-y rounded-lg border">
            {active.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {formatDate(s.created_at)} tarihinde oluşturuldu
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(s.expires_at)} tarihine kadar · {s.view_count} kez açıldı
                  </span>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={revoking}
                  onClick={() => startRevoke(() => revokeShareAction(s.id))}
                  aria-label={`${formatDate(s.created_at)} tarihli bağlantıyı iptal et`}
                >
                  İptal et
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
