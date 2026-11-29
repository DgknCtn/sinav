"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { EllipsisIcon, LogOutIcon, PlusIcon } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";
import { isActive, NAV_ITEMS } from "./nav-items";

/** Aktif bağlantı istek zamanındaki yola bağlı olduğundan Suspense içinde çözülür. */
function WithPathname({ children }: { children: (pathname: string | null) => React.ReactNode }) {
  return (
    <Suspense fallback={children(null)}>
      <PathnameReader>{children}</PathnameReader>
    </Suspense>
  );
}

function PathnameReader({ children }: { children: (pathname: string | null) => React.ReactNode }) {
  return children(usePathname());
}

/** Masaüstü/tablet: md–xl arası yalnızca ikon (erişilebilir ad + ipucu), xl'den itibaren etiketli. */
export function DesktopNav() {
  const items = NAV_ITEMS.filter((i) => i.href !== "/settings");
  return (
    <nav aria-label="Ana menü" className="hidden md:block">
      <WithPathname>
        {(pathname) => (
          <ul className="flex items-center gap-0.5">
            {items.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    title={label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm transition-colors hover:bg-muted hover:text-foreground",
                      active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    <span className="sr-only xl:not-sr-only">{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </WithPathname>
    </nav>
  );
}

/** Mobil alt menü: en sık kullanılan dört hedef ve ortada belirgin "Ekle" eylemi. */
export function MobileTabBar() {
  const [moreOpen, setMoreOpen] = useState(false);
  const bar = NAV_ITEMS.filter((i) => i.mobile !== "more");
  const more = NAV_ITEMS.filter((i) => i.mobile === "more");

  return (
    <WithPathname>
      {(pathname) => (
        <nav
          aria-label="Ana menü"
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-background/85 md:hidden"
        >
          <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-stretch px-1">
            {bar.map(({ href, short, label, icon: Icon, mobile }) => {
              const active = isActive(pathname, href);
              if (mobile === "action") {
                return (
                  <li key={href} className="flex items-center justify-center">
                    <Link
                      href={href}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/25 transition-transform active:scale-95"
                    >
                      <PlusIcon className="size-6" aria-hidden />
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
                      "flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    <Icon className={cn("size-5", active && "stroke-[2.25]")} aria-hidden />
                    {short}
                  </Link>
                </li>
              );
            })}
            <li>
              <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
                <SheetTrigger
                  render={
                    <button
                      type="button"
                      className={cn(
                        "flex h-full w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium",
                        more.some((i) => isActive(pathname, i.href)) ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                  }
                >
                  <EllipsisIcon className="size-5" aria-hidden />
                  Diğer
                </SheetTrigger>
                <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
                  <SheetHeader>
                    <SheetTitle>Diğer</SheetTitle>
                  </SheetHeader>
                  <ul className="grid gap-1 px-4">
                    {more.map(({ href, label, icon: Icon }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={() => setMoreOpen(false)}
                          aria-current={isActive(pathname, href) ? "page" : undefined}
                          className="flex h-12 items-center gap-3 rounded-xl px-3 text-base hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                        >
                          <Icon className="size-5 text-muted-foreground" aria-hidden />
                          {label}
                        </Link>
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
      )}
    </WithPathname>
  );
}
