# Sınav Takip

TYT/AYT deneme sonuçlarını Edesis karnelerinden (PDF ya da kurum portalından otomatik) içe aktaran, kullanıcıya doğrulatan, analiz eden ve aileye anlaşılır biçimde gösteren özel web uygulaması.

**Dokümanlar:**
- Ürün gereksinimleri: [`claude.md`](./claude.md)
- Denetim: [`docs/denetim.md`](./docs/denetim.md)
- Tasarım: [`docs/tasarim.md`](./docs/tasarim.md)
- Bildirimler: [`docs/bildirimler.md`](./docs/bildirimler.md)
- Kurum portalı: [`docs/sinavza.md`](./docs/sinavza.md)
- Veri yönetimi: [`docs/veri-yonetimi.md`](./docs/veri-yonetimi.md)

**Yığın:**
- Next.js 16 (App Router, Cache Components)
- Supabase (Postgres + Auth + özel Storage + pg_cron/pg_net + Vault)
- Tailwind 4 + shadcn/base-ui, Recharts, Zod
- unpdf (pdf.js), @react-pdf/renderer, web-push
- Vitest, Playwright + axe

## Özellikler

- **İçe aktarma**
  - **Edesis karneleri:** TYT karnesi ve birleşik TYT+AYT karnesi okunur: ders analizi (D/Y/B/net/ortalama), puanlar, tüm sıralamalar, ÖSYM eşdeğerleri, geçmiş tablosu ve soru bazlı konu analizi.
  - **Okuma yöntemi:** Koordinat tabanlı; ligatür onarımı yapılır, iptal edilen sorular doğru sayılır. OCR yok, PDF üçüncü tarafa gönderilmez.
  - **Kurum portalından otomatik çekme (Sinavza/Edesis):** Yeni karneler günde üç kez (12.00, 16.00, 20.00) kontrol edilir ve "Onay bekleyen sonuçlar"a düşer.
  - **Paylaş menüsünden yükleme:** Android'de "Paylaş → Sınav Takip" ile PDF doğrudan yüklenir.
  - **Elle giriş** (TYT/AYT).
- **Doğrulama:**
  - Hiçbir sonuç onaysız kaydedilmez.
  - Canlı tutarlılık kontrolleri: D+Y+B=Soru, D−Y/4, grup toplamları, konu analizi ↔ ders tablosu, sıralama ≤ katılımcı.
  - Mükerrer kontrolü yapılır; kayıt tek transaction'da yapılır.
  - Telefonda üç adımlı ekran; PDF alttan açılan panelde.
- **Özet (aile görünümü):**
  - YKS geri sayımı ve büyük "yükseliyor / sabit / düşüyor" göstergesi.
  - Son denemeler ve tek cümlelik özet.
  - Hedefe mesafe ve haftalık plan.
  - Net eğilimi (aralık seçici).
  - "Bu hafta çalışılacaklar" (tek dokunuşla plana ekleme).
- **Analiz:**
  - **Konular:** Konu haritası, konu × sınav tablosu, açıklanabilir öneri kuralı.
  - **Dersler:** Net ve D/Y/B eğilimleri; boş ↔ yanlış dengesi (süre yönetimi, riskli tahmin).
  - **Hedefler:** ÖSYM eşdeğerine göre mesafe.
- **Plan:** Haftalık görevler; önerilerden ya da elle eklenir.
- **Çalışma günlüğü:** Gün, ders, süre, çözülen soru ve doğru. Haftalık özet, seri ve günlük çubuklar gösterilir; haftalık bildirime de eklenir.
- **Deneme takvimi:** Yaklaşan denemeler. Sonuç kaydedilince aynı gün ve türdeki deneme "girildi" olarak işaretlenir. Telefon takvimine abone olunabilir (iPhone/Mac, Google); takvime yalnızca ad, tür ve tarih gider.
- **Veli raporu:** PDF olarak indirme ya da süreli, salt okunur paylaşım bağlantısı (WhatsApp'tan gönderilebilir). Bağlantıda yalnızca ilk ad görünür.
- **Bildirimler (Web Push):** Yeni sonuç, rekor, üst üste düşüş, haftalık özet, plan hatırlatması, kurumdan yeni sonuç. Sessiz saatler var; içerik uçtan uca şifreli.
- **Ayarlar:** Profil, tema, bildirimler, kurum portalı, veli raporu, JSON dışa aktarma, tüm verileri silme ve **Sistem durumu** sayfası.
- **Uygulama gibi kullanım (PWA):**
  - Ana ekrana eklenebilir.
  - Çevrimdışıyken son görülen sayfa gösterilir.
  - Koyu tema ve azaltılmış hareket desteklenir.
  - Dokunma hedefleri en az 44 px.

## Kurulum

1. **Supabase projesi** oluşturun (supabase.com → New project; ücretsiz plan yeterli).
2. **Ortam değişkenleri:** `.env.example` → `.env.local`. Tablo aşağıda.
3. **Şemayı uygulayın:**
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npm run db:push   # tablolar, RLS, bucket, RPC'ler, pg_cron işleri
   ```
4. **Auth (Supabase panelinde):**
   - Kayıt kapalı (*Allow new users to sign up*).
   - Tek hesap: *Users → Add user*.
   - *URL Configuration*: Site URL ve `<site>/auth/confirm`.
5. **Saat başı tetikleyici (bir kez, SQL Editor).** Adres ve anahtar repoda değil, Vault'ta durur:
   ```sql
   select vault.create_secret('https://<site>/api/cron/notify', 'notify_drain_url');
   select vault.create_secret('<CRON_SECRET ile aynı>', 'cron_secret');
   ```
6. **Çalıştırın:** `npm install && npm run dev` → http://localhost:3000

### Ortam değişkenleri

| Değişken | Gerekli olduğu yer | Not |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Her şey | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | Şifre sıfırlama, paylaşım bağlantısı | Üretimde zorunlu |
| `SUPABASE_SECRET_KEY` | Otomatik çekme, bildirim kuyruğu, saat başı işler | **Gizli**, yalnızca sunucu; asla `NEXT_PUBLIC_` yapmayın |
| `CRON_SECRET` | `/api/cron/notify` kimlik doğrulaması | En az 32 karakter (`openssl rand -hex 32`); Vault'taki `cron_secret` ile aynı |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Telefona bildirim | `node -e "console.log(require('web-push').generateVAPIDKeys())"` |
| `E2E_EMAIL`, `E2E_PASSWORD` | Yalnızca testler | Adresi `e2e` ile başlayan ayrı hesap |

Eksik değişken uygulamayı bozmaz; ilgili özellik kapalı kalır. Ayarlar → **Sistem durumu** hangi ayarın eksik olduğunu gösterir (değerleri göstermez).

Kurum portalı kimlik bilgisi ortam değişkeni **değildir**: Ayarlar'dan girilir ve Supabase Vault'ta şifreli saklanır.

### Vercel'e dağıtım

1. vercel.com → *Add New → Project* → GitHub'daki repo (çerçeve otomatik: Next.js).
2. Yukarıdaki ortam değişkenlerini *Production* için ekleyin ve yeniden dağıtın.
3. Bölge `vercel.json` ile Supabase'e yakın `dub1` (İrlanda).
4. Önerilen: Vercel Firewall'da `/api/imports*` ve `/r/*` için hız sınırı.

### CI ve yedekleme (GitHub Actions)

- **`ci.yml`:** Lint, tip, birim testleri, derleme, `npm audit`. Gizli değişkenler varsa Playwright testleri de çalışır.
- **`backup.yml`:** Haftalık şifreli veritabanı yedeği ([`docs/veri-yonetimi.md`](./docs/veri-yonetimi.md)).
- **`dependabot.yml`:** Haftalık bağımlılık güncellemeleri.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` / `npm run build` | Geliştirme / üretim derlemesi |
| `npm run lint` / `npm run typecheck` | Statik kontroller |
| `npm test` | Vitest (aşağıdaki testler) |
| `npm run e2e` | Playwright: masaüstü 1280 + mobil 390; akışlar, taşma, axe (WCAG 2 A/AA), görsel regresyon (macOS) |
| `npm run db:push` / `npm run db:types` | Migration'ları uygula / tipleri üret |

`npm test` şunları kapsar:
- Ayrıştırıcı ve doğrulama.
- Analitik, servisler, rapor, bildirim ve kaynak senkronu.
- PGlite üzerinde gerçek migration + RLS + RPC testleri (Vault taklidiyle).

### Testler ve gizli karneler

Gerçek karneler kişisel veri içerdiğinden repoda tutulmaz. `tests/fixtures/private/` (git dışı) klasörüne konan karneler, `expected.json`'daki kurum netleriyle karşılaştırılır (`tests/parser/edesis-corpus.test.ts`). Klasör yoksa bu testler atlanır. Repoda uydurma sayılarla kurulmuş sentetik karne testleri vardır.

E2E testleri aynı Supabase projesinde ayrı bir test hesabıyla çalışır ve başta/sonda o hesabın verisini siler (yalnızca `e2e…` adresini kabul eder).

## Mimari

- **`lib/parser/edesis`:** Saf ayrıştırıcı.
  - Girişler: `parseEdesisPdf(bytes)` ve `parseEdesisPages(pages)`.
  - Sonuç: `{template, draft, confidence, warnings}`.
  - Sürüm: `PARSER_VERSION`.
- **`lib/parser/validate.ts`:** Kayıt öncesi tutarlılık kontrolleri; sunucu ve istemcide aynı kod.
- **`lib/sources/`:** Kaynaktan bağımsız arayüz (`ExamSource`), Sinavza istemcisi, saf senkron planı (`plan.ts`) ve senkron (`sync.ts`).
- **`lib/notify/`:**
  - Olaylar ve saf olay üretimi (`detect.ts`).
  - Kuyruk: idempotency anahtarı, koşullu üstlenme, artan beklemeyle yeniden deneme, sessiz saatler.
  - Web Push gönderici.
- **`lib/analytics/`:** Eğilim, gidişat, içgörü, konu önerisi, konu haritası, boş/yanlış dengesi, hedef; saf fonksiyonlar.
- **`lib/share/`:** Süreli paylaşım. Anahtar URL'de, veritabanında yalnızca SHA-256 özeti; veri tek `security definer` fonksiyonla okunur.
- **`lib/status/`:** Sistem durumu (kurulum kontrolleri, son çalışma kayıtları).
- **`supabase/migrations`:**
  - Şema, RLS, `confirm_import` / `update_exam` RPC'leri.
  - pg_cron işleri: günlük temizlik, saat başı tetikleyici.
  - Vault kullanan fonksiyonlar.
  - Her migration'ın başında geri alma adımları yazılıdır.
- **Saat başı akış:** pg_cron → pg_net → `POST /api/cron/notify` (`CRON_SECRET`). Sırasıyla vadesi gelen senkronlar, zamanlanmış bildirimler, kuyruk ve son çalışma kaydı.
- **Güvenlik:**
  - CSP ve güvenlik başlıkları (`next.config.ts`).
  - Açık yönlendirme koruması.
  - Tarayıcıdan giriş: Supabase deneme sınırı gerçek kullanıcı IP'sine uygulanır.
  - API hataları JSON; `instrumentation.ts` ile kişisel veri içermeyen yapılandırılmış log.
  - `proxy.ts` yalnızca yönlendirir; yetki kontrolü `requireUser()` / `getApiContext()` ve RLS ile yapılır.

## Bilinen sınırlar

- **Kurum portalı resmi API değildir.** Edesis arayüzünü değiştirirse senkron durur; Sistem durumu ve bildirim bunu gösterir. Resmi yol için Edesis'ten `clientId` gerekir ([`docs/sinavza.md`](./docs/sinavza.md)).
- **Diğer karne biçimleri:** Yalnızca AYT'nin girildiği (TYT'siz) ya da EA/SÖZ öğrencisinin karnesi henüz gerçek örnekle denenmedi. Ayrıştırıcı uyarıyla taslak üretir.
- **iOS:**
  - Paylaş menüsünden yükleme desteklenmez; dosya seçme yolu vardır.
  - Bildirim için uygulama ana ekrana eklenmelidir (iOS 16.4+).
- **Vercel ücretsiz katmanı:** Fonksiyon süresi 60 sn; senkron bu yüzden çalışma başına en fazla 4 karne işler.
- **Supabase ücretsiz planı:** 7 gün işlem olmazsa projeyi duraklatır. Saat başı tetikleyici veritabanını kullandığı için bu pratikte olmaz.
- **Paylaşılan rapor:** Geçersiz bağlantıda üretimde HTTP durumu 200 kalabilir; içerik "bulunamadı" ekranıdır ve `noindex` eklenir.
- **Ligatür onarımı:** Sözlük ve ünlü uyumu sezgiseline dayanır. Nadiren yanlış harf seçilirse konu adı doğrulama ekranında görünür ve "Konuları birleştir" ile düzeltilebilir.
- **Dosya sınırı:** 4 MB (Vercel istek gövdesi sınırı; gerçek karneler ~100–250 KB).
