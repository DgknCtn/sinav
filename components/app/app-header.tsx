import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { DesktopNav } from "./app-nav";
import { ProfileMenu } from "./profile-menu";

export function AppHeader({ profileName }: { profileName: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/75">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 md:h-16">
        <Link href="/" className="mr-1 flex items-center gap-2 font-semibold tracking-tight lg:mr-3">
          <BrandMark className="size-7" />
          <span>Sınav Takip</span>
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center">
          <ProfileMenu name={profileName} />
        </div>
      </div>
    </header>
  );
}
