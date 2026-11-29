import type { Metadata } from "next";
import Link from "next/link";
import { CompassIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

export default function RootNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
      <EmptyState
        className="w-full"
        icon={CompassIcon}
        title="Sayfa bulunamadı"
        description="Bağlantı hatalı olabilir ya da sayfa kaldırılmış olabilir."
        action={
          <Link href="/" className={buttonVariants()}>
            Ana sayfaya git
          </Link>
        }
      />
    </main>
  );
}
