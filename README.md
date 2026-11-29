# Sınav Takip

TYT/AYT deneme sonuçlarını Edesis PDF'lerinden içe aktaran, kullanıcıya doğrulatan ve analiz eden özel web uygulaması.
Ürün gereksinimleri: [`claude.md`](./claude.md) · Veri yönetimi: [`docs/veri-yonetimi.md`](./docs/veri-yonetimi.md)

**Yığın:** Next.js 16 (App Router, Cache Components) · Supabase (Postgres + Auth + özel Storage + pg_cron) · Tailwind + shadcn/ui · Recharts · Zod · unpdf (pdf.js) · @react-pdf/renderer · Vitest · Playwright + axe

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
- **Genel bakış:** özet kartı (son deneme ve değişim, YKS geri sayımı, "bugün odaklan" konusu, haftalık plan ilerlemesi),
  TYT/AYT göstergeleri, kurala dayalı "öne çıkanlar" (rekor, 3 denemelik seri, düşüş, artan boşlar, yanlış oranı,
  hedef hızı), eğilim grafikleri, son sınav özeti, güçlü/gelişmeli dersler.
- **Haftalık plan:** önerilerden tek dokunuşla görev, elle görev; görev tamamlanınca bağlı öneri de kapanır.
- **Ders net hedefleri:** ders başına hedef, ilerleme ve hedefe yetişmek için gereken hız.
- **Veli raporu:** son 30 gün / 3 ay / 1 yıl için tek tıkla PDF (eğilim, denemeler, konular, hedefler, plan).
- **Sınavlarım, sınav ayrıntısı, düzenleme (revizyon geçmişiyle), silme, iki sınav karşılaştırması.**
- **Ders analizi** (ders başına net ve D/Y/B eğilimleri), **Konular** (konu × sınav tablosu, açıklanabilir öneri kuralı,
  tamamlandı/ertele, konu birleştirme), **Hedefler** (ÖSYM eşdeğerine göre mesafe, yüzdelik eğilimi).
- **Ayarlar:** profil (AYT puan türü, YKS tarihi), açık/koyu tema, veli raporu, JSON dışa aktarma, tüm verileri silme.
- **Mobil öncelikli arayüz:** alt menü, kart görünümleri, 40 px dokunma hedefleri, ana ekrana eklenebilir (manifest).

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

1. vercel.com → *Add New → Project* → GitHub'daki `sinav` reposunu içe aktarın (çerçeve otomatik: Next.js).
2. Ortam değişkenleri: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `NEXT_PUBLIC_SITE_URL` (üretim adresi, ör. `https://sinav-takip.vercel.app`; üretimde zorunlu).
3. Supabase → Authentication → URL Configuration: *Site URL* = üretim adresi, *Redirect URLs*'e
   `<üretim adresi>/auth/confirm` ekleyin.
4. Bölge `vercel.json` ile Supabase'e yakın `dub1` (İrlanda); PDF uçlarında `maxDuration = 30`.
5. Önerilen: Vercel → Firewall'da `/login` (POST), `/api/imports` ve `/api/imports/*/confirm` için hız sınırı kuralı.

### CI ve yedekleme (GitHub Actions)

- `.github/workflows/ci.yml`: her push/PR'da lint, tip, birim testleri, derleme, `npm audit`. Gizli değişkenler
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `E2E_EMAIL`, `E2E_PASSWORD` tanımlıysa
  main'e push'ta Playwright testleri de çalışır.
- `.github/workflows/backup.yml`: her pazartesi şifreli (AES-256) veritabanı yedeği; `SUPABASE_DB_URL` ve
  `BACKUP_PASSPHRASE` gizli değişkenlerini ister. Ayrıntı: [`docs/veri-yonetimi.md`](./docs/veri-yonetimi.md).
- `.github/dependabot.yml`: haftalık bağımlılık güncellemeleri.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` / `npm run build` | Geliştirme sunucusu / üretim derlemesi |
| `npm run lint` / `npm run typecheck` | Statik kontroller |
| `npm test` / `npm run test:coverage` | Vitest: ayrıştırıcı, doğrulama, analitik, servisler, rapor, bileşen render ve **PGlite üzerinde gerçek migration + RLS + RPC** testleri |
| `npm run e2e` | Playwright uçtan uca testler (aşağıya bakın) |
| `npm run db:push` / `npm run db:types` | Migration'ları uygula / tipleri üret |

### Testler ve gizli örnek PDF

Gerçek sınav PDF'leri kişisel veri içerdiğinden repoda tutulmaz. `tests/fixtures/private/` klasörüne
`tyt-mikroorijinal-2026-10-09.pdf` adıyla konduğunda altın test ve entegrasyon testleri çalışır, yoksa atlanır.
Yeni bir rapor biçimi desteklendiğinde örneği bu klasöre ekleyip altın testini yazın (regresyon güvencesi).

E2E testleri aynı Supabase projesinde **ayrı bir test kullanıcısıyla** çalışır (RLS ile gerçek veriden yalıtılmış).
Testler yalnızca e-postası `e2e` ile başlayan hesabı kabul eder ve başta/sonda o hesabın verisini siler:
```bash
npx playwright install chromium
# .env.local içinde E2E_EMAIL=e2e-…  ve E2E_PASSWORD=…
npm run e2e          # masaüstü + mobil; akışlar, taşma ve axe (WCAG 2 A/AA) kontrolü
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
GET    /api/reports?days=30|90|365       (veli için PDF gelişim raporu)
```

## Mimari notlar

- `lib/parser/edesis` — saf ayrıştırıcı (`parseEdesisPdf(buffer) → {draft, confidence, warnings}`), `PARSER_VERSION`
- `lib/parser/validate.ts` — kayıt öncesi tutarlılık kontrolleri (sunucu ve istemcide aynı kod)
- `supabase/migrations` — şema, RLS, `confirm_import` / `update_exam` RPC'leri (security invoker)
- `lib/analytics` — eğilim, karşılaştırma, hedef, içgörü ve konu öneri kuralları (saf fonksiyonlar, test edilir)
- `lib/report` — rapor modeli (saf) ve PDF belgesi; yazı tipleri `lib/report/fonts` (SIL OFL)
- `lib/supabase/paginate.ts` — PostgREST'in 1000 satır sınırına takılmadan okuma
- Güvenlik: CSP ve güvenlik başlıkları (`next.config.ts`), açık yönlendirme koruması (`lib/auth/redirect.ts`),
  API hataları JSON olarak döner ve `instrumentation.ts` ile yapılandırılmış log üretir.
- `proxy.ts` yalnızca yönlendirir; yetki kontrolü `requireUser()` / `getApiContext()` ve RLS ile yapılır.

## Bilinen sınırlar

- **AYT:** Edesis AYT rapor şablonu henüz örnek PDF ile doğrulanmadı. Ayrıştırıcı AYT'yi tanırsa uyarıyla taslak
  üretir; güvenilir yol şimdilik elle giriştir. Örnek gelince `lib/domain/subjects.ts` eşlemeleri ve altın test eklenecek.
- Ligatür çözümü sözlük + ünlü uyumu sezgiseline dayanır; nadiren yanlış harf seçilirse konu adı doğrulama ekranında
  görünür ve "Konuları birleştir" ile düzeltilebilir.
- Dosya sınırı 4 MB'dir (Vercel istek gövdesi sınırı; gerçek raporlar ~120 KB).
