# Uygulama planı ve güncel durum

_Son güncelleme: 2026-11-29_

Ürün gereksinimleri: [`claude.md`](../claude.md) · Kurulum ve API: [`README.md`](../README.md) · Veri yönetimi: [`veri-yonetimi.md`](./veri-yonetimi.md)

## Alınan kararlar

| Konu | Karar |
|---|---|
| Yığın | Next.js 16 (App Router, Cache Components) + Supabase (Postgres, Auth, özel Storage), Vercel'de barındırma |
| Hesap modeli | Tek ortak hesap (öğrenci + aile), kayıt kapalı; veri modelinde kullanıcı ≠ öğrenci profili |
| PDF okuma | `unpdf` ile koordinat tabanlı, OCR yok, PDF 3. tarafa gönderilmez |
| Net kuralı | D − Y/4 (örnek raporla doğrulandı); PDF'deki kaynak net saklanır, üzerine yazılmaz |
| Konu analizi | Edesis raporunda soru bazlı konu verisi var → MVP'ye alındı (`exam_question_results`, `exam_topic_results` görünümü) |
| "Son 6 sınav" tablosu | Önceki sınavlar **özet kayıt** (`source_kind = history_table`) olarak eklenir; PDF'i sonradan gelirse yükseltilir |
| AYT | Örnek PDF gelene kadar elle giriş; ders kataloğu ÖSYM test yapısına göre hazır |
| Dosya sınırı | 4 MB (Vercel 4,5 MB istek sınırı; gerçek rapor ~120 KB) |
| Hedefe mesafe | Yalnızca ÖSYM eşdeğer sıralamasıyla hesaplanır (deneme sıralaması farklı katılımcı grubu) |
| Öneri kuralı | `topic-rule-v2`: TYT ve AYT için ayrı son 5 deneme, konu başına ≥ 2 soru, skor = yanlış oranı + 0,7 × boş oranı (+0,2 son denemede kaçırıldıysa), eşik 0,5; kullanıcı önceliği korunur, tamamlanan konu sonraki denemede kaçırılırsa yeniden açılır |

## Aşamalar

| # | Aşama | Durum | Commit |
|---|---|---|---|
| 1 | İskelet: Next.js, Supabase şeması + RLS + özel bucket, giriş/parola sıfırlama, profil kurulumu | ✅ | `0d9842e` |
| 2 | Edesis PDF ayrıştırıcı, ligatür çözümü, tutarlılık kontrolleri, altın test | ✅ | `47021ad` |
| 3 | İçe aktarma akışı: yükleme API, doğrulama ekranı, mükerrer kontrolü, `confirm_import` RPC, özet kayıtlar, elle giriş | ✅ | `965b491` |
| 4 | Dashboard, Sınavlarım, sınav ayrıntısı/düzenleme/silme, karşılaştırma, ders analizi, API uçları | ✅ | `b65714f` |
| 5 | Konular + öneriler, hedefler | ✅ | `f304827` |
| 6 | Ayarlar, güvenlik başlıkları, E2E senaryoları, dokümanlar | ✅ | `c2c924c` |
| — | **Profesyonelleştirme (Kasım 2026)** | | |
| F0 | Next 16.4.6 (kritik açıklar), CSP, açık yönlendirme, env doğrulaması | ✅ | `115a17c` |
| F1 | Veri bütünlüğü: 1000 satır sınırı, düzenleme kaybı, öneri önceliği, elle AYT toplamı, kısıtlar, indeksler, saklama (pg_cron) | ✅ | `3e8fbd8` |
| F2 | Tasarım sistemi: font düzeltmesi, indigo palet, koyu tema, tipografi, dokunma hedefleri, PWA, iskeletler | ✅ | `d36c9ad` |
| F3 | Mobil: alt menü, kart görünümleri, filtre paneli, mobil doğrulama ekranı, onaylı silme, grafikler | ✅ | `465d5dc` |
| F4–F5 | Yeni genel bakış, içgörüler + YKS geri sayımı, ders net hedefleri, haftalık plan, veli PDF raporu | ✅ | `ee39266`, `77ea251` |
| F6 | E2E yeniden yazıldı (masaüstü + mobil, axe, taşma), servis testleri, kapsam ölçümü | ✅ | `32c283d` |
| F7 | CI, Dependabot, yedekleme iş akışı, instrumentation, Vercel ayarları, Supabase parola sıkılaştırma | ✅ (yayın bekliyor) | — |
| 7 | AYT PDF şablonu | ⏳ Örnek AYT PDF bekleniyor | — |

Doğrulama durumu: 135 birim/entegrasyon testi geçiyor (16'sı özel PDF olmadığı için atlanıyor), 22 Playwright senaryosu
masaüstü ve mobilde geçiyor, lint/tip/derleme temiz, üretim bağımlılıklarında açık yok. Şifre sıfırlama akışı canlı
projede uçtan uca denendi.

## Kullanıcının yapacakları (sırayla)

1. **Vercel:** vercel.com'da GitHub reposunu içe aktar, üç ortam değişkenini gir (README → Vercel'e dağıtım), üretim
   adresini Supabase *Site URL* / *Redirect URLs*'e ekle (adres belli olunca bu adımı ben de yapabilirim).
2. **GitHub gizli değişkenleri** (Settings → Secrets and variables → Actions): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `E2E_EMAIL`, `E2E_PASSWORD` (CI'da E2E için); `SUPABASE_DB_URL`,
   `BACKUP_PASSPHRASE` (haftalık yedek için).
3. **Örnek PDF'i** `tests/fixtures/private/` klasörüne kopyala (atlanan 16 test + PDF E2E senaryosu çalışır).
4. Supabase ücretsiz planı 7 gün işlem olmayınca projeyi duraklatır; düzenli kullanımda sorun olmaz, uzun aradan sonra
   panelden "Restore" gerekir.

## Kaldığımız yerden devam — sıradaki işler

1. **Yayın:** Vercel adresi belli olunca Supabase URL ayarları, CSP'nin üretimde kontrolü (`curl -I`), ilk gerçek
   kullanım turu.
2. **Örnek PDF ile:** ayrıştırıcıyı `extractPages` / `parseEdesisPages` olarak ayırıp anonimleştirilmiş JSON fixture
   üret; atlanan testler CI'da da çalışsın. `lib/` kapsamı şu an %53 — açığın çoğu bu ayrıştırıcı.
3. **Geri yükleme provası:** ilk yedek artifact'ı ile `docs/veri-yonetimi.md` prosedürü (yerelde pg_dump/Docker yok).
4. **Aşama 7 — AYT:** örnek AYT PDF'i gelince eşlemeler ve altın test.
5. Görsel regresyon (`toHaveScreenshot`) — demo verisi sabitlendikten sonra.

## Açık sorular

- PDF'deki "ORT" sütunu genel mi kurum ortalaması? (Arayüzde nötr "Ortalama" olarak gösteriliyor.)
- Farklı deneme yayınlarında Edesis rapor şablonu aynı mı?
- 2027 YKS tarihi ÖSYM tarafından açıklanınca Ayarlar'dan girilmeli (şimdilik Haziran'ın 3. cumartesisi tahmini).
