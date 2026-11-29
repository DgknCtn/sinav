"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileUpIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MAX_BYTES = 4 * 1024 * 1024;

export function UploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(f: File | undefined | null) {
    setError(null);
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError("Dosya 4 MB sınırını aşıyor.");
      return;
    }
    setFile(f);
  }

  // Yavaş bağlantıda dosya, sayfa etkileşimli olmadan seçilmiş olabilir; seçim kaybolmasın
  useEffect(() => {
    const early = inputRef.current?.files?.[0];
    if (early) pick(early);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Önce bir PDF dosyası seçin.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/imports", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.message ?? "Dosya işlenemedi.");
        setBusy(false);
        return;
      }
      router.push(`/import/${json.importId}`);
    } catch {
      setError("Bağlantı hatası: dosya yüklenemedi. Lütfen tekrar deneyin.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label
        htmlFor="pdf"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed bg-background px-6 py-12 text-center transition-colors focus-within:border-ring hover:bg-muted/50",
          dragging && "border-primary bg-muted/60",
        )}
      >
        <FileUpIcon className="size-10 text-muted-foreground" aria-hidden />
        <span className="font-medium">
          {file ? file.name : "Edesis sonuç PDF'ini sürükleyip bırakın veya seçin"}
        </span>
        <span className="text-sm text-muted-foreground">Yalnızca metin tabanlı PDF · en fazla 4 MB</span>
        <input
          ref={inputRef}
          id="pdf"
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </label>

      <div aria-live="polite" className="min-h-5 text-sm">
        {error ? (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        ) : busy ? (
          <p className="text-muted-foreground">PDF okunuyor ve sonuçlar çıkarılıyor…</p>
        ) : null}
      </div>

      <Button type="submit" disabled={busy || !file}>
        {busy ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
        {busy ? "İşleniyor…" : "Yükle ve sonuçları çıkar"}
      </Button>
    </form>
  );
}
