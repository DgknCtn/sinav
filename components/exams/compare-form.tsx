"use client";

import { useRef, useState } from "react";
import { GitCompareIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Sınav listesindeki "pick" kutularını izler: en fazla iki seçime izin verir ve tam iki
 * sınav seçildiğinde ekranın altında karşılaştırma çubuğu gösterir.
 */
export function CompareForm({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  const [count, setCount] = useState(0);
  // Seçim kutuları yalnızca karşılaştırma modunda görünür; liste normalde sade kalır
  const [selecting, setSelecting] = useState(false);

  const picks = () => [...(ref.current?.querySelectorAll<HTMLInputElement>('input[name="pick"]') ?? [])];
  const onChange = (e: React.FormEvent<HTMLFormElement>) => {
    const target = e.target as HTMLInputElement;
    if (target.name !== "pick") return;
    // Aynı sınav masaüstü tablosunda ve mobil kartta ayrı kutularla temsil edilir; ikisi eşitlenir
    picks()
      .filter((i) => i.value === target.value && i !== target)
      .forEach((i) => (i.checked = target.checked));
    const selected = new Set(picks().filter((i) => i.checked).map((i) => i.value));
    if (selected.size > 2) {
      picks()
        .filter((i) => i.value === target.value)
        .forEach((i) => (i.checked = false));
      toast("En fazla iki sınav karşılaştırılabilir.");
      return;
    }
    setCount(selected.size);
  };
  const clear = () => {
    picks().forEach((i) => (i.checked = false));
    setCount(0);
    setSelecting(false);
  };

  return (
    <form
      ref={ref}
      action="/exams/compare"
      method="get"
      onChange={onChange}
      onSubmit={(e) => {
        // Gizli (diğer görünümdeki) kopyalar URL'ye iki kez yazılmasın
        const seen = new Set<string>();
        picks().forEach((i) => {
          i.disabled = !i.checked || seen.has(i.value);
          if (i.checked) seen.add(i.value);
        });
        if (seen.size !== 2) {
          e.preventDefault();
          picks().forEach((i) => (i.disabled = false));
        }
      }}
    >
      <div className="mb-3 flex justify-end">
        <Button type="button" variant={selecting ? "secondary" : "outline"} onClick={() => (selecting ? clear() : setSelecting(true))}>
          {selecting ? (
            <>
              <XIcon aria-hidden /> Seçimi bitir
            </>
          ) : (
            <>
              <GitCompareIcon aria-hidden /> İki sınavı karşılaştır
            </>
          )}
        </Button>
      </div>
      <div data-selecting={selecting} className="group/cmp">
        {children}
      </div>
      <div
        aria-live="polite"
        className={
          selecting
            ? "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-4 pb-3 md:bottom-0 md:pb-[calc(env(safe-area-inset-bottom)+1rem)]"
            : "sr-only"
        }
      >
        {selecting ? (
          <div className="mx-auto flex max-w-xl items-center gap-3 rounded-2xl border bg-popover p-2 pl-4 shadow-lg">
            <p className="flex-1 text-sm">
              {count === 2 ? "2 sınav seçildi" : count === 1 ? "Bir sınav daha seçin" : "Karşılaştırılacak iki sınavı seçin"}
            </p>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Seçimi temizle" onClick={clear}>
              <XIcon />
            </Button>
            <Button type="submit" disabled={count !== 2}>
              <GitCompareIcon aria-hidden /> Karşılaştır
            </Button>
          </div>
        ) : null}
      </div>
    </form>
  );
}
