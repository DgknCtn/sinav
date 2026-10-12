import Link from "next/link";
import { LogOutIcon } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { DesktopNav, MobileNav } from "./app-nav";

export function AppHeader({ profileName }: { profileName: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
        <MobileNav />
        <Link href="/" className="mr-2 font-semibold tracking-tight">
          Sınav Takip
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-sm text-muted-foreground sm:inline">{profileName}</span>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="sm" aria-label="Oturumu kapat">
              <LogOutIcon />
              <span className="hidden sm:inline">Çıkış</span>
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
