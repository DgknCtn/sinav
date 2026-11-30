import { z } from "zod";

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

const MISSING =
  "Supabase ortam değişkenleri eksik veya hatalı: NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY tanımlanmalı (.env.example dosyasına bakın).";

export function getSupabaseEnv() {
  // NEXT_PUBLIC_* değişkenleri derlemede satır içine yazıldığından tek tek okunur.
  // Panelden kopyalanırken eklenen boşluk/satır sonu anahtarı geçersiz kılmasın
  const parsed = schema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: (
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    )?.trim(),
  });
  if (!parsed.success) throw new Error(MISSING);
  return { url: parsed.data.NEXT_PUBLIC_SUPABASE_URL, key: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
}

/** Şifre sıfırlama bağlantıları için kök adres; üretimde tanımsız bırakılamaz. */
export function getSiteUrl() {
  const value = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (value) return value.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL üretimde tanımlanmalı (ör. https://sinav.example.com).");
  }
  return "http://localhost:3000";
}
