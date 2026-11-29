"use client";

import { useState } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** Mobilde filtre formunu alttan açılan panelde gösterir; form sunucu bileşeni olarak gelir. */
export function FilterSheet({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" className="md:hidden" />}>
        <SlidersHorizontalIcon aria-hidden />
        Filtreler{count > 0 ? ` (${count})` : ""}
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <SheetHeader>
          <SheetTitle>Filtreler</SheetTitle>
          <SheetDescription>Seçimler sayfadaki tüm grafik ve tablolara uygulanır.</SheetDescription>
        </SheetHeader>
        <div className="px-4" onSubmit={() => setOpen(false)}>
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
