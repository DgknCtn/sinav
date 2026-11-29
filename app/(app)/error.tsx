"use client";

import Link from "next/link";
import { AlertTriangleIcon } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";

/** Veritabanı veya ağ hatalarında kullanıcıya işlemin başarısız olduğunu açıkça bildirir. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState
      role="alert"
      tone="danger"
      icon={AlertTriangleIcon}
      title="Bir şeyler ters gitti"
      description="Veriler yüklenemedi ya da işlem tamamlanamadı. Hiçbir değişiklik kaydedilmiş sayılmaz; bağlantınızı kontrol edip tekrar deneyin."
      action={
        <>
          <Button onClick={reset}>Tekrar dene</Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Genel bakışa dön
          </Link>
        </>
      }
    >
      {error.digest ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Hata referansı: <span className="font-mono">{error.digest}</span>
        </p>
      ) : null}
    </EmptyState>
  );
}
