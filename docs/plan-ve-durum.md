# Uygulama planı ve güncel durum

_Son güncelleme: 2026-10-12_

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
| 1 | İskelet: Next.js, Supabase şeması + RLS + özel bucket, giriş/parola sıfırlama, profil kurulumu | ✅ Tamam | `0d9842e` |
| 2 | Edesis PDF ayrıştırıcı, ligatür çözümü, tutarlılık kontrolleri, altın test | ✅ Tamam | `47021ad` |
| 3 | İçe aktarma akışı: yükleme API, doğrulama ekranı, mükerrer kontrolü, `confirm_import` RPC, özet kayıtlar, elle giriş | ✅ Tamam | `965b491` |
| 4 | Dashboard, Sınavlarım, sınav ayrıntısı/düzenleme/silme, karşılaştırma, ders analizi, API uçları | ✅ Tamam | `b65714f` |
| 5 | Konular + öneriler, hedefler | ✅ Tamam | `f304827` |
| 6 | Ayarlar (dışa aktarma, tüm veriyi silme), güvenlik başlıkları, E2E senaryoları, dokümanlar | ✅ Tamam | `c2c924c` |
| 7 | AYT PDF şablonu | ⏳ Örnek AYT PDF bekleniyor | — |

Doğrulama durumu: 90 birim/entegrasyon testi geçiyor (PGlite üzerinde gerçek migration + RLS + RPC dahil), lint/tip kontrolü/üretim derlemesi temiz, oturumsuz erişim smoke testi geçti.
**Henüz yapılmadı:** gerçek Supabase projesiyle tarayıcıda uçtan uca deneme ve Playwright E2E çalıştırması.

## Kullanıcının yapacakları (sırayla)

1. Supabase projesi aç; `.env.example` → `.env.local` (URL + publishable key).
2. `npx supabase login` → `npx supabase link --project-ref <ref>` → `npm run db:push`
3. Supabase panelinde: kayıt kapalı, *Add user* ile ortak hesap, Redirect URL'lere `<site>/auth/confirm`.
4. `npm run dev` → giriş → profil → örnek PDF'i yükle.
5. (İsteğe bağlı) Vercel'e bağla: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
6. Node 22'ye geç (Supabase kütüphanesi Node 20 için uyarı veriyor).

## Kaldığımız yerden devam — sıradaki işler

1. **Gerçek ortamda ilk deneme:** Kullanıcı 1–4. adımları yaptıktan sonra akışı birlikte test et (yükleme → doğrulama → kayıt → dashboard), çıkan hataları düzelt.
2. **E2E:** Test kullanıcısıyla `npx playwright install chromium` + `E2E_EMAIL=… E2E_PASSWORD=… npm run e2e`.
3. **Aşama 7 — AYT:** Örnek AYT PDF'i `tests/fixtures/private/` altına konunca `lib/parser/edesis` + `lib/domain/subjects.ts` eşlemelerini doğrula, altın test yaz.
4. **Yeni Edesis örnekleri:** Farklı yayın/kurum raporlarını fixture olarak ekleyip regresyon testleri yaz.
5. **Yedek/geri yükleme provası:** `docs/veri-yonetimi.md` prosedürünü bir kez uçtan uca dene.
6. **P1 fikirleri (PRD §2.3):** çalışma planı ve takvim, dönemsel PDF rapor dışa aktarma, birden fazla hedefin karşılaştırılması, otomatik içgörüler.

## Açık sorular

- PDF'deki "ORT" sütunu genel mi kurum ortalaması? (Arayüzde nötr "Ortalama" olarak gösteriliyor.)
- Farklı deneme yayınlarında Edesis rapor şablonu aynı mı?
