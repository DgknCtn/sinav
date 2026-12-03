"use client";

import Link from "next/link";
import { useTransition } from "react";
import { CalendarCheckIcon, CalendarPlusIcon } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { addRecommendationToPlanAction } from "@/lib/plan/actions";

/** Öneriyi tek dokunuşla bu haftanın planına ekler; eklenmişse plana bağlantı olur. */
export function AddToPlanButton({ id, topic, inPlan, size = "sm" }: { id: string; topic: string; inPlan: boolean; size?: "sm" | "default" }) {
  const [pending, start] = useTransition();
  if (inPlan) {
    return (
      <Link href="/plan" className={buttonVariants({ size, variant: "ghost", className: "text-success" })}>
        <CalendarCheckIcon aria-hidden /> Planda
      </Link>
    );
  }
  return (
    <Button
      size={size}
      variant="outline"
      disabled={pending}
      aria-label={`${topic} konusunu bu haftanın planına ekle`}
      onClick={() =>
        start(async () => {
          const r = await addRecommendationToPlanAction(id);
          if (r.ok) toast.success(`“${topic}” bu haftanın planına eklendi`);
          else toast.error(r.message ?? "Plana eklenemedi.");
        })
      }
    >
      <CalendarPlusIcon aria-hidden /> Plana ekle
    </Button>
  );
}
