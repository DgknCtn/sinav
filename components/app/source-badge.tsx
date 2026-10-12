import { Badge } from "@/components/ui/badge";
import type { SourceKind } from "@/lib/data/types";

const LABELS: Record<SourceKind, { text: string; title: string }> = {
  pdf: { text: "PDF", title: "PDF'den içe aktarıldı ve doğrulandı" },
  history_table: { text: "Özet", title: "Başka bir raporun geçmiş tablosundan; yalnızca netler ve sıralama" },
  manual: { text: "Elle", title: "Elle girildi" },
};

export function SourceBadge({ kind }: { kind: SourceKind }) {
  const l = LABELS[kind];
  return (
    <Badge variant={kind === "pdf" ? "secondary" : "outline"} title={l.title}>
      {l.text}
    </Badge>
  );
}
