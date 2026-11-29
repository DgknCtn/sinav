import Link from "next/link";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { ExamFilters } from "@/lib/analytics/series";
import { formatDate } from "@/lib/domain/numbers";
import { cn } from "@/lib/utils";
import { FilterSheet } from "./filter-sheet";

type Filters = ExamFilters & { q?: string; ranked?: boolean; source?: string; subject?: string | null };
type Params = Record<string, string | undefined>;

const SOURCE_LABEL: Record<string, string> = { pdf: "PDF", history_table: "Özet", manual: "Elle" };

function toParams(f: Filters): Params {
  return {
    type: f.type ?? undefined,
    last: f.last ? String(f.last) : undefined,
    from: f.from ?? undefined,
    to: f.to ?? undefined,
    q: f.q,
    source: f.source,
    ranked: f.ranked ? "1" : undefined,
    subject: f.subject ?? undefined,
  };
}

function href(action: string, params: Params) {
  const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const qs = sp.toString();
  return qs ? `${action}?${qs}` : action;
}

/**
 * Sayfadaki tüm bileşenlere aynı anda uygulanan filtreler (GET formu → URL'de saklanır).
 * Sınav türü tek dokunuşla değişir; diğer alanlar masaüstünde satır içi, mobilde alt panelde.
 */
export function FilterBar({
  action,
  filters,
  showType = true,
  allowAllTypes = true,
  subjectOptions,
  dates = true,
  extra,
}: {
  action: string;
  filters: Filters;
  showType?: boolean;
  /** Ders analizi gibi tek türe özgü sayfalarda "Tümü" seçeneği gösterilmez. */
  allowAllTypes?: boolean;
  /** Konular sayfası: ders seçimi */
  subjectOptions?: { value: string; label: string }[];
  /** Tarih aralığını uygulamayan sayfalarda alanlar gösterilmez */
  dates?: boolean;
  extra?: "exams";
}) {
  const params = toParams(filters);
  const chips: { key: keyof Params; label: string }[] = [];
  if (filters.subject && subjectOptions) {
    chips.push({ key: "subject", label: subjectOptions.find((o) => o.value === filters.subject)?.label ?? filters.subject });
  }
  if (filters.last) chips.push({ key: "last", label: `Son ${filters.last} sınav` });
  if (dates && filters.from) chips.push({ key: "from", label: `${formatDate(filters.from)} sonrası` });
  if (dates && filters.to) chips.push({ key: "to", label: `${formatDate(filters.to)} öncesi` });
  if (extra === "exams" && filters.q) chips.push({ key: "q", label: `“${filters.q}”` });
  if (extra === "exams" && filters.source) chips.push({ key: "source", label: SOURCE_LABEL[filters.source] ?? filters.source });
  if (extra === "exams" && filters.ranked) chips.push({ key: "ranked", label: "Sıralaması olanlar" });

  const fields = (idp: string, stacked: boolean) => (
    <form action={action} method="get" aria-label="Filtreler" className={cn(stacked ? "grid gap-4" : "flex flex-wrap items-end gap-3")}>
      {showType && filters.type ? <input type="hidden" name="type" value={filters.type} /> : null}
      {subjectOptions ? (
        <Field label="Ders" htmlFor={`${idp}-subject`} stacked={stacked}>
          <NativeSelect id={`${idp}-subject`} name="subject" defaultValue={filters.subject ?? ""} className={stacked ? "" : "w-56"}>
            <option value="">Tüm dersler</option>
            {subjectOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <Field label="Dönem" htmlFor={`${idp}-last`} stacked={stacked}>
        <NativeSelect id={`${idp}-last`} name="last" defaultValue={filters.last ? String(filters.last) : ""} className={stacked ? "" : "w-36"}>
          <option value="">Tüm sınavlar</option>
          <option value="3">Son 3 sınav</option>
          <option value="5">Son 5 sınav</option>
          <option value="10">Son 10 sınav</option>
        </NativeSelect>
      </Field>
      {dates ? (
        <>
          <Field label="Başlangıç" htmlFor={`${idp}-from`} stacked={stacked}>
            <Input id={`${idp}-from`} type="date" name="from" defaultValue={filters.from ?? ""} className={stacked ? "" : "w-40"} />
          </Field>
          <Field label="Bitiş" htmlFor={`${idp}-to`} stacked={stacked}>
            <Input id={`${idp}-to`} type="date" name="to" defaultValue={filters.to ?? ""} className={stacked ? "" : "w-40"} />
          </Field>
        </>
      ) : null}
      {extra === "exams" && (
        <>
          <Field label="Deneme adı" htmlFor={`${idp}-q`} stacked={stacked}>
            <Input id={`${idp}-q`} name="q" type="search" defaultValue={filters.q ?? ""} placeholder="Ara…" className={stacked ? "" : "w-44"} />
          </Field>
          <Field label="Kaynak" htmlFor={`${idp}-source`} stacked={stacked}>
            <NativeSelect id={`${idp}-source`} name="source" defaultValue={filters.source ?? ""} className={stacked ? "" : "w-32"}>
              <option value="">Tümü</option>
              <option value="pdf">PDF</option>
              <option value="history_table">Özet</option>
              <option value="manual">Elle</option>
            </NativeSelect>
          </Field>
          <label className="flex min-h-10 items-center gap-2.5 text-sm md:min-h-9">
            <input type="checkbox" name="ranked" value="1" defaultChecked={filters.ranked} className="size-5 accent-primary md:size-4" />
            Sıralaması olanlar
          </label>
        </>
      )}
      <div className={cn("flex gap-2", stacked && "pt-2")}>
        <Button type="submit" className={stacked ? "flex-1" : ""}>
          Uygula
        </Button>
        <Link
          href={href(action, { type: params.type })}
          className="inline-flex h-10 items-center px-3 text-sm text-muted-foreground underline-offset-4 hover:underline md:h-9"
        >
          Temizle
        </Link>
      </div>
    </form>
  );

  return (
    <section aria-label="Filtreler" className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {showType ? (
          <nav aria-label="Sınav türü" className="inline-flex rounded-lg border bg-card p-0.5">
            {(allowAllTypes ? ([null, "TYT", "AYT"] as const) : (["TYT", "AYT"] as const)).map((t) => {
              const active = (filters.type ?? null) === t;
              return (
                <Link
                  key={t ?? "all"}
                  href={href(action, { ...params, type: t ?? undefined, subject: undefined })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 min-w-16 items-center justify-center rounded-md px-3 text-sm transition-colors md:h-8",
                    active ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t ?? "Tümü"}
                </Link>
              );
            })}
          </nav>
        ) : null}
        <FilterSheet count={chips.length}>{fields("fm", true)}</FilterSheet>
      </div>

      <div className="hidden rounded-xl border bg-card p-3 md:block">{fields("fd", false)}</div>

      {chips.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Etkin filtreler">
          {chips.map((c) => (
            <li key={c.key}>
              <Link
                href={href(action, { ...params, [c.key]: undefined })}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-2 pl-3 text-xs hover:bg-muted"
              >
                {c.label}
                <XIcon className="size-3.5 text-muted-foreground" aria-hidden />
                <span className="sr-only">filtresini kaldır</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Field({ label, htmlFor, stacked, children }: { label: string; htmlFor: string; stacked: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", !stacked && "space-y-1")}>
      <label htmlFor={htmlFor} className={cn("text-muted-foreground", stacked ? "text-sm" : "text-xs")}>
        {label}
      </label>
      {children}
    </div>
  );
}
