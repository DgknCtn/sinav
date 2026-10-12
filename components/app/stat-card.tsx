import { Card, CardContent } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  sub,
  footer,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card size="sm" className="gap-1">
      <CardContent className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        {sub ? <div className="text-xs text-muted-foreground">{sub}</div> : null}
        {footer ? <div className="text-xs">{footer}</div> : null}
      </CardContent>
    </Card>
  );
}
