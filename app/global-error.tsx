"use client";

import "./globals.css";

/**
 * Kök düzen dahil her şey çöktüğünde gösterilir; kendi <html>/<body> etiketlerini kurar.
 * Tema sağlayıcısı burada yoktur, bu yüzden yalnızca temel token'lar kullanılır.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="tr">
      <body className="flex min-h-svh items-center justify-center bg-background p-6 font-sans text-foreground">
        <div role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="type-page-title">Uygulama yüklenemedi</h1>
          <p className="text-sm text-muted-foreground">
            Beklenmeyen bir hata oluştu. Verileriniz etkilenmedi; sayfayı yeniden yüklemeyi deneyin.
          </p>
          {error.digest ? (
            <p className="text-xs text-muted-foreground">
              Hata referansı: <span className="font-mono">{error.digest}</span>
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Tekrar dene
          </button>
        </div>
      </body>
    </html>
  );
}
