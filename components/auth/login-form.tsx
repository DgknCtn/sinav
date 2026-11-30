"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/client";
import { FormMessage } from "./auth-shell";

const loginSchema = z.object({
  email: z.email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(1, "Parola gerekli."),
});

const subscribe = () => () => {};

/**
 * Giriş tarayıcıdan doğrudan Supabase'e yapılır: Supabase'in IP başına deneme sınırı
 * böylece gerçek kullanıcının IP'sine uygulanır (sunucu tarafı girişte tüm istekler
 * Vercel'in ortak IP'sinden gelir ve sınır herkes için tek olur).
 */
export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | undefined>(linkError ? "Bağlantı geçersiz veya süresi dolmuş." : undefined);
  const [pending, setPending] = useState(false);
  // Sayfa etkileşimli olmadan gönderilirse form, parolayı adrese yazabilecek varsayılan davranışa düşer
  const ready = useSyncExternalStore(subscribe, () => true, () => false);

  // Giriş ekranına dönüldüyse (çıkış, oturum süresi) cihazda saklanan sayfa kopyaları silinir
  useEffect(() => {
    navigator.serviceWorker?.controller?.postMessage("clear-pages");
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = loginSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setPending(true);
    setError(undefined);
    const { error: authError } = await createClient().auth.signInWithPassword(parsed.data);
    if (authError) {
      setPending(false);
      if (authError.code === "invalid_credentials") return setError("E-posta veya parola hatalı.");
      if (authError.status === 429) return setError("Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.");
      return setError("Giriş şu anda yapılamıyor. Lütfen biraz sonra tekrar deneyin.");
    }
    router.replace(safeRedirectPath(next));
    router.refresh();
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="email">E-posta</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Parola</Label>
          <Link href="/forgot-password" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
            Parolamı unuttum
          </Link>
        </div>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <div aria-live="polite">
        <FormMessage error={error} />
      </div>
      <Button type="submit" className="w-full" disabled={!ready || pending}>
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </Button>
    </form>
  );
}
