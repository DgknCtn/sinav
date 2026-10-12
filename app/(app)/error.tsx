"use client";

import { AlertTriangleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Veritabanı veya ağ hatalarında kullanıcıya işlemin başarısız olduğunu açıkça bildirir. */
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
      <AlertTriangleIcon className="mb-4 size-10 text-destructive" aria-hidden />
      <h2 className="text-lg font-medium">Bir şeyler ters gitti</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        Veriler yüklenemedi ya da işlem tamamlanamadı. Hiçbir değişiklik kaydedilmiş sayılmaz; bağlantınızı kontrol edip tekrar deneyin.
      </p>
      <Button className="mt-6" onClick={reset}>Tekrar dene</Button>
    </div>
  );
}
