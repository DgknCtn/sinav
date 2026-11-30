"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { ANALYSIS_NAV, isActive } from "./nav-items";

function Tabs({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Analiz bölümleri" className="mb-5 grid grid-cols-3 rounded-lg border bg-card p-1">
      {ANALYSIS_NAV.map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center justify-center rounded-md text-sm transition-colors md:h-9",
              active ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

const noop = () => () => {};

/** Aktif sekme hidrasyondan sonra işaretlenir (bkz. app-nav: paylaşılan kabukta adres bilgisi yok). */
function ActiveTabs() {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  return <Tabs pathname={hydrated ? pathname : null} />;
}

/** Konular, Dersler ve Hedefler tek "Analiz" bölümünün sekmeleridir. */
export function AnalysisTabs() {
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <ActiveTabs />
    </Suspense>
  );
}
