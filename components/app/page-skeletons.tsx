import { Skeleton } from "@/components/ui/skeleton";

function Busy({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-6">
      <span className="sr-only">Yükleniyor…</span>
      {children}
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton />
      <Skeleton className="h-40 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </Busy>
  );
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Busy>
      <HeaderSkeleton />
      <Skeleton className="h-12 rounded-xl" />
      <div className="space-y-2">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    </Busy>
  );
}

export function FormSkeleton() {
  return (
    <Busy>
      <HeaderSkeleton />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
        <Skeleton className="hidden h-64 rounded-xl lg:block" />
      </div>
    </Busy>
  );
}
