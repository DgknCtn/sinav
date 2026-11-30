export function PageHeader({
  title,
  description,
  actions,
  titleHidden = false,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** Sekme çubuğu başlık işlevi gördüğünde (Analiz) başlık yalnızca ekran okuyuculara gösterilir */
  titleHidden?: boolean;
}) {
  return (
    <div className={titleHidden ? "mb-4 flex flex-col gap-3" : "mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"}>
      <div className="space-y-1">
        <h1 className={titleHidden ? "sr-only" : "type-page-title text-balance"}>{title}</h1>
        {description ? <p className="max-w-2xl text-sm text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
