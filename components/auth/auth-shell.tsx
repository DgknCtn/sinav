import { BrandMark } from "@/components/app/brand-mark";

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-svh flex-col items-center bg-background px-4 pt-[max(3rem,12svh)] pb-10">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-3">
          <BrandMark className="size-12" />
          <div>
            <p className="text-2xl font-bold tracking-tight">Sınav Takip</p>
            <p className="text-sm text-muted-foreground">Deneme sonuçları, gidişat ve çalışma planı tek yerde.</p>
          </div>
        </div>
        <section aria-labelledby="auth-title" className="space-y-5 border-t-[1.5px] border-form pt-5">
          <div className="space-y-1">
            <h1 id="auth-title" className="text-lg font-bold">
              {title}
            </h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {children}
        </section>
      </div>
    </main>
  );
}

export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (message) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    );
  }
  return null;
}
