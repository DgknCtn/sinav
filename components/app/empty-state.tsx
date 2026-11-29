import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-accent text-accent-foreground",
  danger: "bg-destructive-soft text-destructive",
} as const;

/** Boş, hata ve "bulunamadı" durumlarının ortak görünümü. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "neutral",
  role,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: React.ReactNode;
  action?: React.ReactNode;
  tone?: keyof typeof TONES;
  role?: "alert" | "status";
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={role}
      className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center md:py-16", className)}
    >
      <span className={cn("mb-4 flex size-14 items-center justify-center rounded-2xl", TONES[tone])}>
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="type-section-title text-lg">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div> : null}
      {children}
    </div>
  );
}
