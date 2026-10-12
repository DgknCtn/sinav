# Sınav Takip

TYT/AYT deneme sonuçlarını Edesis PDF'lerinden içe aktaran, kullanıcıya doğrulatan ve analiz eden özel web uygulaması.
Ürün gereksinimleri: [`claude.md`](./claude.md) · Veri yönetimi: [`docs/veri-yonetimi.md`](./docs/veri-yonetimi.md)

**Yığın:** Next.js 16 (App Router, Cache Components) · Supabase (Postgres + Auth + özel Storage) · Tailwind + shadcn/ui · Recharts · Zod · unpdf (pdf.js) · Vitest · Playwright

## Özellikler

- **PDF içe aktarma:** Edesis TYT raporundan başlık, ders analizi (D/Y/B/net/ortalama), puan ve tüm sıralamalar
  (genel/kurum/şube/sınıf + katılımcı), ÖSYM eşdeğer sıralamaları, "son 6 sınav" tablosu ve **soru bazlı konu analizi**.
  Koordinat tabanlı tablo okuma; PDF'deki ligatür bozulmaları düzeltilir; OCR yok, PDF üçüncü tarafa gönderilmez.
- **Doğrulama ekranı:** hiçbir sonuç onaysız kaydedilmez; türetilen/bulunamayan alanlar işaretlenir, tutarlılık kontrolleri
  canlı çalışır (D+Y+B=Soru, D−Y/4, grup toplamları, konu analizi ↔ ders tablosu, sıralama ≤ katılımcı). PDF yan panelde.
- **Geçmiş tablosundan özet kayıtlar:** tek PDF ile önceki 5 sınav net/sıralama düzeyinde eklenir; o sınavın PDF'i
  sonradan yüklenince kayıt tamamlanır.
- **Mükerrer kontrolü** (dosya özeti + tür/tarih/ad), **idempotent onay**, tek transaction'da kayıt (Postgres RPC).
- **Elle giriş** (TYT/AYT) — AYT PDF şablonu doğrulanana kadar AYT için bu yol kullanılır.
- **Genel bakış:** KPI'lar (son/en yüksek/son 3 ortalama, önceki karşılaştırılabilir sınava göre değişim, sıralama,
  hedef), TYT ve AYT için ayrı eğilim grafikleri, son sınav özeti, güçlü/zayıf alanlar, öncelikli tekrar listesi.
- **Sınavlarım, sınav ayrıntısı, düzenleme (revizyon geçmişiyle), silme, iki sınav karşılaştırması.**
- **Ders analizi** (ders başına net ve D/Y/B eğilimleri), **Konular** (konu × sınav tablosu, açıklanabilir öneri kuralı,
  tamamlandı/ertele, konu birleştirme), **Hedefler** (ÖSYM eşdeğerine göre mesafe, yüzdelik eğilimi).
- **Ayarlar:** profil, JSON dışa aktarma, tüm verileri silme.

## Kurulum

1. **Supabase projesi oluştur** (supabase.com → New project).
2. **Ortam değişkenleri:** `.env.example` → `.env.local`; Supabase → Project Settings → API'deki URL ve publishable key.
3. **Şemayı uygula:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:push        # supabase/migrations/* uygulanır (tablolar, RLS, bucket, RPC'ler)
   ```
4. **Auth ayarları (Supabase panelinde):**
   - Authentication → Sign In / Providers → **Allow new users to sign up: kapalı**
   - Authentication → Users → **Add user** ile tek hesabı oluştur (öğrenci ve aile aynı hesabı kullanır)
   - Authentication → URL Configuration → Site URL'i ve `<site>/auth/confirm` adresini Redirect URL'lere ekle
5. **Çalıştır:** `npm install && npm run dev` → http://localhost:3000 → giriş → profil kurulumu → ilk PDF.

### Vercel'e dağıtım

Projeyi Vercel'e bağlayıp `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ve
`NEXT_PUBLIC_SITE_URL` (üretim adresi) değişkenlerini tanımlayın. Node.js 22+ önerilir.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` / `npm run build` | Geliştirme sunucusu / üretim derlemesi |
| `npm run lint` / `npm run typecheck` | Statik kontroller |
| `npm test` | Vitest: ayrıştırıcı, doğrulama, analitik, bileşen render ve **PGlite üzerinde gerçek migration + RLS + RPC** testleri |
| `npm run e2e` | Playwright uçtan uca testler (aşağıya bakın) |
| `npm run db:push` / `npm run db:types` | Migration'ları uygula / tipleri üret |

### Testler ve gizli örnek PDF

Gerçek sınav PDF'leri kişisel veri içerdiğinden repoda tutulmaz. `tests/fixtures/private/` klasörüne
`tyt-mikroorijinal-2026-10-09.pdf` adıyla konduğunda altın test ve entegrasyon testleri çalışır, yoksa atlanır.
Yeni bir rapor biçimi desteklendiğinde örneği bu klasöre ekleyip altın testini yazın (regresyon güvencesi).

E2E testleri bir **test** Supabase projesi ve kullanıcısı ister:
```bash
npx playwright install chromium
E2E_EMAIL=... E2E_PASSWORD=... npm run e2e
```

## API

Tüm uçlar oturum gerektirir (yoksa `401`); her sorgu RLS ile kullanıcının profiliyle sınırlıdır.

```http
POST   /api/imports                      (multipart, alan: file)
GET    /api/imports/{importId}
POST   /api/imports/{importId}/confirm   {draft, historyRows, upgradeExamId, allowDuplicate}
GET    /api/exams?type&from&to&last      POST /api/exams {draft}
GET    /api/exams/{id}  PATCH /api/exams/{id} {draft, reason}  DELETE /api/exams/{id}?deletePdf=1
GET    /api/exams/{id}/subjects
GET    /api/analytics/overview | trends | subjects
GET    /api/goals  POST /api/goals  PATCH|DELETE /api/goals/{id}
GET    /api/recommendations  PATCH /api/recommendations/{id} {status, priority?}
GET    /api/documents/{id}/download      (60 sn imzalı URL'ye yönlendirir)
GET    /api/export                       (tüm verilerin JSON dökümü)
```

## Mimari notlar

- `lib/parser/edesis` — saf ayrıştırıcı (`parseEdesisPdf(buffer) → {draft, confidence, warnings}`), `PARSER_VERSION`
- `lib/parser/validate.ts` — kayıt öncesi tutarlılık kontrolleri (sunucu ve istemcide aynı kod)
- `supabase/migrations` — şema, RLS, `confirm_import` / `update_exam` RPC'leri (security invoker)
- `lib/analytics` — eğilim, karşılaştırma, hedef ve konu öneri kuralları (saf fonksiyonlar, test edilir)
- `proxy.ts` yalnızca yönlendirir; yetki kontrolü `requireUser()` / `getApiContext()` ve RLS ile yapılır.

## Bilinen sınırlar

- **AYT:** Edesis AYT rapor şablonu henüz örnek PDF ile doğrulanmadı. Ayrıştırıcı AYT'yi tanırsa uyarıyla taslak
  üretir; güvenilir yol şimdilik elle giriştir. Örnek gelince `lib/domain/subjects.ts` eşlemeleri ve altın test eklenecek.
- Ligatür çözümü sözlük + ünlü uyumu sezgiseline dayanır; nadiren yanlış harf seçilirse konu adı doğrulama ekranında
  görünür ve "Konuları birleştir" ile düzeltilebilir.
- Dosya sınırı 4 MB'dir (Vercel istek gövdesi sınırı; gerçek raporlar ~120 KB).
