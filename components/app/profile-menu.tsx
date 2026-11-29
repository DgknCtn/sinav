"use client";

import Link from "next/link";
import { ChevronDownIcon, FileDownIcon, LogOutIcon, SettingsIcon, UserRoundIcon } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme-toggle";

/** Masaüstü profil menüsü: ayarlar, tema ve çıkış. */
export function ProfileMenu({ name }: { name: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Profil menüsü"
            className="flex h-10 items-center gap-2 rounded-lg pr-2 pl-1 md:h-9 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          />
        }
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <UserRoundIcon className="size-4" aria-hidden />
        </span>
        <span className="hidden max-w-40 truncate font-medium sm:inline">{name}</span>
        <ChevronDownIcon className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Hesap</DropdownMenuLabel>
          <DropdownMenuItem className="py-2" render={<Link href="/settings" />}>
            <SettingsIcon aria-hidden /> Ayarlar
          </DropdownMenuItem>
          <DropdownMenuItem className="py-2" render={<a href="/api/reports?days=30" />}>
            <FileDownIcon aria-hidden /> Veli raporu (son 30 gün)
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <div className="p-1.5">
          <ThemeToggle className="w-full" />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="py-2" variant="destructive" onClick={() => signOut()}>
          <LogOutIcon aria-hidden /> Oturumu kapat
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
