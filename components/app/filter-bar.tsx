import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { ExamFilters } from "@/lib/analytics/series";

/**
 * Sayfadaki tüm bileşenlere aynı anda uygulanan filtreler (GET formu → URL'de saklanır).
 */
export function FilterBar({
  action,
  filters,
  showType = true,
  extra,
}: {
  action: string;
  filters: ExamFilters & { q?: string; ranked?: boolean; source?: string };
  showType?: boolean;
  extra?: "exams";
}) {
  return (
    <form action={action} method="get" className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3" aria-label="Filtreler">
      {showType && (
        <div className="space-y-1">
          <label htmlFor="f-type" className="text-xs text-muted-foreground">Sınav türü</label>
          <NativeSelect id="f-type" name="type" defaultValue={filters.type ?? ""} className="w-28">
            <option value="">Tümü</option>
            <option value="TYT">TYT</option>
            <option value="AYT">AYT</option>
          </NativeSelect>
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="f-last" className="text-xs text-muted-foreground">Dönem</label>
        <NativeSelect id="f-last" name="last" defaultValue={filters.last ? String(filters.last) : ""} className="w-36">
          <option value="">Tüm sınavlar</option>
          <option value="3">Son 3 sınav</option>
          <option value="5">Son 5 sınav</option>
          <option value="10">Son 10 sınav</option>
        </NativeSelect>
      </div>
      <div className="space-y-1">
        <label htmlFor="f-from" className="text-xs text-muted-foreground">Başlangıç</label>
        <Input id="f-from" type="date" name="from" defaultValue={filters.from ?? ""} className="w-40" />
      </div>
      <div className="space-y-1">
        <label htmlFor="f-to" className="text-xs text-muted-foreground">Bitiş</label>
        <Input id="f-to" type="date" name="to" defaultValue={filters.to ?? ""} className="w-40" />
      </div>
      {extra === "exams" && (
        <>
          <div className="space-y-1">
            <label htmlFor="f-q" className="text-xs text-muted-foreground">Deneme adı</label>
            <Input id="f-q" name="q" defaultValue={filters.q ?? ""} placeholder="Ara…" className="w-44" />
          </div>
          <div className="space-y-1">
            <label htmlFor="f-source" className="text-xs text-muted-foreground">Kaynak</label>
            <NativeSelect id="f-source" name="source" defaultValue={filters.source ?? ""} className="w-32">
              <option value="">Tümü</option>
              <option value="pdf">PDF</option>
              <option value="history_table">Özet</option>
              <option value="manual">Elle</option>
            </NativeSelect>
          </div>
          <label className="flex h-8 items-center gap-2 text-sm">
            <input type="checkbox" name="ranked" value="1" defaultChecked={filters.ranked} />
            Sıralaması olanlar
          </label>
        </>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm">Uygula</Button>
        <Link href={action} className="inline-flex h-7 items-center px-2 text-sm text-muted-foreground underline-offset-4 hover:underline">
          Sıfırla
        </Link>
      </div>
    </form>
  );
}
