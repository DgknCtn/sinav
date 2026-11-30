"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, useSyncExternalStore } from "react";
import { EllipsisIcon, LogOutIcon, PlusIcon } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";
import { ANALYSIS_ICON, ANALYSIS_NAV, isActive, MORE_NAV, PRIMARY_NAV } from "./nav-items";

/** Aktif bağlantı istek zamanındaki yola bağlı olduğundan Suspense içinde çözülür. */
function WithPathname({ children }: { children: (pathname: string | null) => React.ReactNode }) {
  return (
    <Suspense fallback={children(null)}>
      <PathnameReader>{children}</PathnameReader>
    </Suspense>
  );
}

const noop = () => () => {};

/**
 * Aktif sekme yalnızca hidrasyondan sonra işaretlenir. Vercel'in sunduğu paylaşılan uygulama
 * kabuğu (Partial Prefetching) adres bilgisini içermez; ilk çizimde işaretlemek sunucu HTML'iyle
 * uyuşmazlık (React #418) üretiyordu.
 */
function PathnameReader({ children }: { children: (pathname: string | null) => React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  return children(hydrated ? pathname : null);
}

const inAnalysis = (pathname: string | null) => isActive(pathname, "/analiz");

/** Masaüstü/tablet üst menüsü: Özet · Sınavlar · Analiz · Plan ve ayrı "Sınav ekle" düğmesi. */
export function DesktopNav() {
  const links = [
    PRIMARY_NAV[0],
    PRIMARY_NAV[1],
    { href: ANALYSIS_NAV[0].href, label: "Analiz", icon: ANALYSIS_ICON, match: "/analiz" },
    PRIMARY_NAV[3],
  ];
  return (
    <WithPathname>
      {(pathname) => (
        <nav aria-label="Ana menü" className="hidden flex-1 items-center gap-1 md:flex">
          <ul className="flex items-center gap-0.5">
            {links.map(({ href, label, icon: Icon, ...rest }) => {
              const active = "match" in rest ? inAnalysis(pathname) : isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-11 items-center gap-2 px-3 text-sm transition-colors hover:text-foreground",
                      active ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                    {active ? <span aria-hidden className="absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-form" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href="/import"
            className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
          >
            <PlusIcon className="size-4" aria-hidden /> Sınav ekle
          </Link>
        </nav>
      )}
    </WithPathname>
  );
}

/** Telefon alt menüsü: dört sekme ve ortada "Sınav ekle". Diğer her şey "Daha fazla" panelinde. */
export function MobileTabBar() {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <WithPathname>
      {(pathname) => {
        const moreActive = inAnalysis(pathname) || isActive(pathname, "/settings");
        return (
          <nav
            aria-label="Ana menü"
            className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-card/85 md:hidden"
          >
            <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-stretch px-1">
              {PRIMARY_NAV.map(({ href, label, icon: Icon, ...rest }) => {
                const active = isActive(pathname, href);
                if ("action" in rest) {
                  return (
                    <li key={href} className="flex items-center justify-center">
                      <Link
                        href={href}
                        aria-label={label}
                        aria-current={active ? "page" : undefined}
                        className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background transition-transform active:scale-95"
                      >
                        <Icon className="size-6" aria-hidden />
                      </Link>
                    </li>
                  );
                }
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-full min-h-11 flex-col items-center justify-center gap-1 text-[0.6875rem]",
                        active ? "font-semibold text-form-strong" : "text-muted-foreground",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      {label}
                    </Link>
                  </li>
                );
              })}
              <li className="col-start-5 row-start-1">
                <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
                  <SheetTrigger
                    render={
                      <button
                        type="button"
                        className={cn(
                          "flex h-full min-h-11 w-full flex-col items-center justify-center gap-1 text-[0.6875rem]",
                          moreActive ? "font-semibold text-form-strong" : "text-muted-foreground",
                        )}
                      />
                    }
                  >
                    <EllipsisIcon className="size-5" aria-hidden />
                    Daha fazla
                  </SheetTrigger>
                  <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                    <SheetHeader>
                      <SheetTitle>Daha fazla</SheetTitle>
                    </SheetHeader>
                    <div className="space-y-1 px-4">
                      <p className="px-3 pb-1 text-xs text-muted-foreground">Analiz</p>
                      <ul className="grid grid-cols-3 gap-2">
                        {ANALYSIS_NAV.map(({ href, label, icon: Icon }) => (
                          <li key={href}>
                            <Link
                              href={href}
                              onClick={() => setMoreOpen(false)}
                              aria-current={isActive(pathname, href) ? "page" : undefined}
                              className="flex h-20 flex-col items-center justify-center gap-2 rounded-xl border text-sm aria-[current=page]:border-form aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                            >
                              <Icon className="size-5" aria-hidden />
                              {label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <ul className="grid gap-1 px-4">
                      {MORE_NAV.map(({ href, label, icon: Icon, ...rest }) => (
                        <li key={href}>
                          {"download" in rest ? (
                            <a href={href} className="flex h-12 items-center gap-3 rounded-xl px-3 text-base hover:bg-muted">
                              <Icon className="size-5 text-muted-foreground" aria-hidden />
                              {label}
                            </a>
                          ) : (
                            <Link
                              href={href}
                              onClick={() => setMoreOpen(false)}
                              aria-current={isActive(pathname, href) ? "page" : undefined}
                              className="flex h-12 items-center gap-3 rounded-xl px-3 text-base hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                            >
                              <Icon className="size-5 text-muted-foreground" aria-hidden />
                              {label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className="space-y-3 border-t px-4 pt-4">
                      <ThemeToggle className="w-full" />
                      <form action={signOut}>
                        <button type="submit" className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-base text-destructive hover:bg-destructive-soft">
                          <LogOutIcon className="size-5" aria-hidden />
                          Oturumu kapat
                        </button>
                      </form>
                    </div>
                  </SheetContent>
                </Sheet>
              </li>
            </ul>
          </nav>
        );
      }}
    </WithPathname>
  );
}
