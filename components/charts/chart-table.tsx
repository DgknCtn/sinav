/** Grafiklerin erişilebilir tablo görünümü (ekran okuyucular ve renk ayırt edemeyenler için). */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs text-muted-foreground underline-offset-4 hover:underline">
        Tablo olarak göster
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              {columns.map((c, i) => (
                <th key={`${c}-${i}`} scope="col" className={i > 1 ? "py-1.5 pr-2 text-right font-medium" : "py-1.5 pr-2 font-medium"}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b last:border-0">
                {r.map((cell, j) => (
                  <td key={j} className={j > 1 ? "py-1.5 pr-2 text-right tabular-nums" : "py-1.5 pr-2"}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
