# Sınav Takip

TYT/AYT deneme sonuçlarını Edesis PDF'lerinden içe aktaran, doğrulatan ve analiz eden özel web uygulaması.
Ürün gereksinimleri: [`claude.md`](./claude.md).

**Yığın:** Next.js 16 (App Router, Cache Components) · Supabase (Postgres + Auth + özel Storage) · Tailwind + shadcn/ui · Zod · Vitest

## Kurulum

1. **Supabase projesi oluştur** (supabase.com → New project).
2. **Ortam değişkenleri:** `.env.example` dosyasını `.env.local` olarak kopyala ve Supabase → Project Settings → API'deki URL ile publishable key'i yaz.
3. **Şemayı uygula:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:push        # supabase/migrations/* uygulanır
   npm run db:types       # isteğe bağlı: lib/supabase/database.types.ts üretir
   ```
4. **Auth ayarları (Supabase panelinde):**
   - Authentication → Sign In / Providers → **Allow new users to sign up: kapalı**
   - Authentication → Users → **Add user** ile tek hesabı oluştur (öğrenci ve aile aynı hesabı kullanır)
   - Authentication → URL Configuration → Site URL ve Redirect URL'lere `<site>/auth/confirm` ekle
5. **Çalıştır:** `npm install && npm run dev` → http://localhost:3000 → giriş → profil kurulumu.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi |
| `npm run lint` / `npm run typecheck` | Statik kontroller |
| `npm test` | Vitest birim testleri |
| `npm run db:push` | Migration'ları bağlı Supabase projesine uygular |

## Güvenlik notları

- Tüm tablolarda RLS açık; veriler `student_profiles.owner_user_id = auth.uid()` üzerinden sınırlanır.
- PDF'ler `exam-pdfs` özel bucket'ında `<user_id>/<document_id>.pdf` yolunda tutulur.
- `proxy.ts` yalnızca yönlendirme yapar; asıl yetki kontrolü sunucu tarafında `requireUser()` / `requireProfile()` ve RLS ile yapılır.
- Gerçek sınav PDF'leri `tests/fixtures/private/` altında tutulur ve git'e eklenmez.
