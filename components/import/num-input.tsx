"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

function fmt(v: number | null) {
  return v == null ? "" : String(v).replace(".", ",");
}

/** "28,5" / "28.5" / "3.965" girişlerini kabul eder; boş → null (asla 0 değil). */
export function parseInput(text: string, integer: boolean): number | null | undefined {
  const t = text.trim().replace(/\s/g, "");
  if (t === "") return null;
  const normalized = integer ? t.replace(/\./g, "") : t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return undefined;
  if (integer && !Number.isInteger(n)) return undefined;
  return n;
}

export function NumInput({
  value,
  onChange,
  integer = false,
  invalid,
  tone,
  className,
  label,
  readOnly,
  title,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  integer?: boolean;
  invalid?: boolean;
  /** Ayrıştırıcı güveni: medium = türetildi, low = bulunamadı */
  tone?: "medium" | "low";
  className?: string;
  label: string;
  readOnly?: boolean;
  title?: string;
}) {
  const [text, setText] = useState(fmt(value));
  const [bad, setBad] = useState(false);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(fmt(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      aria-label={label}
      aria-invalid={invalid || bad || undefined}
      title={title}
      readOnly={readOnly}
      value={text}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        setText(fmt(value));
        setBad(false);
      }}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseInput(e.target.value, integer);
        if (n === undefined) {
          setBad(true);
          return;
        }
        setBad(false);
        onChange(n);
      }}
      className={cn(
        "h-10 w-full min-w-14 rounded-md border border-input bg-background px-2 text-right text-base tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8 md:text-sm",
        // Renk tek başına anlam taşımaz: türetilen değer kesikli, düşük güven kalın kenarlıkla ayrılır
        tone === "medium" && "border-dashed border-warning bg-warning-soft",
        tone === "low" && "border-2 border-warning bg-warning-soft",
        (invalid || bad) && "border-destructive ring-3 ring-destructive/20",
        readOnly && "bg-muted text-muted-foreground",
        className,
      )}
    />
  );
}
