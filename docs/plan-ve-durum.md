# Uygulama planı ve güncel durum

_Son güncelleme: 2026-12-03_

Ürün gereksinimleri: [`claude.md`](../claude.md) · Kurulum: [`README.md`](../README.md) · Denetim: [`denetim.md`](./denetim.md) · Veri yönetimi: [`veri-yonetimi.md`](./veri-yonetimi.md)

## Alınan kararlar

| Konu | Karar |
|---|---|
| Yığın | Next.js 16 + Supabase (Postgres, Auth, Storage, pg_cron/pg_net, Vault), Vercel (Hobby), ücretsiz katmanlar |
| Hesap modeli | Tek ortak hesap (öğrenci + aile), kayıt kapalı, rol yok; veri modelinde kullanıcı ≠ öğrenci profili |
| Tasarım (G1, 30.11) | "Optik form": kâğıt zemin, grafit, optik pembesi `#D9436A`, Atkinson Hyperlegible; 4 sekme + Ekle, aile görünümlü Özet ([`tasarim.md`](./tasarim.md)) |
| PDF okuma | `unpdf`, koordinat tabanlı, OCR yok; PDF üçüncü tarafa gönderilmez. Şablonlar: `edesis-tyt-v1`, `edesis-tyt-ayt-v1` (ayrıştırıcı `edesis-1.1.0`) |
| İptal edilen soru | Herkes için doğru sayılır (kurumun ders tablosu gibi); konu olarak alınmaz |
| Net kuralı | D − Y/4; PDF'deki kaynak net saklanır, üzerine yazılmaz |
| Öneri kuralı | `topic-rule-v2` (TYT/AYT ayrı son 5 deneme, ≥ 2 soru, yanlış + 0,7 × boş) |
| Bildirim kanalı (03.12) | Yalnızca Web Push (ücretsiz). E-posta şimdilik yok; WhatsApp ücretli servis gerektirir, onay bekler |
| Faz 4 sırası (G4, 03.12) | Konu haritası → boş/yanlış dengesi → paylaşım bağlantısı → puan bandı → kurum ortalaması → takvim → günlük |
| Paylaşım bağlantısı (03.12) | 1/7/30 gün (varsayılan 30), yalnızca ilk ad, her an iptal; anahtar yalnızca özetiyle saklanır |
| Deneme takvimi (04.12) | Elle eklenir, aynı gün + türdeki sonuçla otomatik eşleşir; telefon takvimine abonelik (her telefon için ayrı, iptal edilebilir bağlantı; takvime yalnızca ad, tür, tarih gider) |
| Kurum portalı (G2, 03.12) | Sinavza/Edesis'ten otomatik çekme; kimlik bilgisi Vault'ta, Ayarlar'dan yönetilir; sonuçlar asla onaysız kaydedilmez. Kontrol günde 3 kez (12.00/16.00/20.00); karne portalın "Karne" akışıyla istek üzerine üretilir (10.12 portal değişikliği) |

## Aşamalar

### İlk sürüm ve profesyonelleştirme (Ekim–Kasım 2026)

MVP aşamaları 1–6 ve F0–F7: `0d9842e` … `95a202d`. Ayrıntı git geçmişinde.

### v2: denetim, yeniden tasarım, otomatik çekme, bildirimler (Aralık 2026)

| Faz | İçerik | Commit |
|---|---|---|
| 0 | Denetim raporu (Lighthouse, güvenlik, UX, ayrıştırıcı riskleri) | `3636cea` |
| 1a | Giriş tarayıcıdan (gerçek IP'ye deneme sınırı), tüm cihazlardan çıkış | `bc3fc13` |
| 1b–1c | Optik form kimliği, 4 sekmeli yapı, aile görünümlü Özet, tüm sayfalar | `79e9eee`, `acfca0b` |
| 1d | PWA (service worker, çevrimdışı), paylaş menüsünden yükleme, adımlı mobil doğrulama, görsel regresyon | `739f2bf`, `4103b99`, `5eab7f4` |
| 2 | Sinavza araştırması; birleşik TYT+AYT karnesi, iptal sorular; otomatik çekme | `5e94dba`, `0a2630e`, `a9288e5` |
| 3 | Web Push, kuyruk + yeniden deneme + sessiz saatler, saat başı zamanlayıcı | `7dd6888` |
| 4a–4c | Konu haritası + plana ekleme; boş/yanlış dengesi; süreli paylaşım bağlantısı | `b818546`, `b989f2c`, `33ee02f` |
| 4f | Çalışma günlüğü: gün/ders/süre/soru/doğru, haftalık özet, seri, günlük çubuklar; Özet ve haftalık bildirime eklendi | `0232cba` |
| 4e | Deneme takvimi: yaklaşan denemeler, sonuçla otomatik eşleşme, telefon takvimi aboneliği (iCalendar), Özet'te sıradaki deneme | `5ab1ebb` |
| 4d | Deneme ortalamasıyla kıyas (Dersler kartı, Özet satırı) | `22f1ffe` |
| 5 | Sistem durumu sayfası, son çalışma kaydı, dokümanlar, maliyet özeti | `662e362` |

**Doğrulama:**
- Birim/entegrasyon testleri ve 38 Playwright senaryosu (masaüstü + mobil, axe, taşma) geçiyor.
- Canlıda 30 senaryo geçiyor.
- 13 gerçek karne uyarısız okunuyor; netler kurum portalınınkiyle aynı.

## Kullanıcının yapacakları

1. **Sinavza parolasını değiştir.** Kullanıcı adı TC kimlik numarası ve varsayılan parola onunla aynı.
2. **Vercel ortam değişkenleri** (Production) ekle ve yeniden dağıt:
   - `SUPABASE_SECRET_KEY`, `CRON_SECRET`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

   Değerler `.env.local`'da. Vault'taki tetikleyici adresi ve anahtarı zaten kurulu.
3. **Canlıda bağlan ve aç:** Ayarlar → Kurum portalı → yeni parolayla bağlan. Her aile telefonunda Ayarlar → Bildirimler → "Bu cihazda aç" (iPhone'da önce ana ekrana ekle).
4. **Kontrol et:** Ayarlar → **Sistem durumu**. Tüm satırlar yeşil olmalı; zamanlayıcı en geç bir saat içinde "son çalışma" gösterir.
5. **GitHub gizli değişkenleri** (CI'da E2E ve haftalık yedek için): README → CI.

## Riskler

| Risk | Etki | Azaltma |
|---|---|---|
| Kurum portalı resmi API değil | Edesis arayüzü değişirse otomatik çekme durur | Senkron hata bildirir, Sistem durumu gösterir; PDF yükleme ve paylaş menüsü yolu her zaman çalışır; resmi yol için Edesis'ten `clientId` istenebilir |
| Karne biçimi değişikliği | Yeni şablon "bilinmeyen" düşer | Sessiz kayıt yok; uyarı + elle düzeltme; gerçek karne derlemi ve sentetik testler regresyonu yakalar |
| Kurum karneleri herkese açık CDN'de | Bağlantıyı bilen karneyi indirebilir (Edesis tarafı) | Bizde adresler log'a, veritabanına, bildirime yazılmaz |
| Tek ortak hesap | Kimin ne yaptığı ayrılmaz | Bilinçli karar; revizyon geçmişi var |
| Supabase ücretsiz plan duraklatma | 7 gün işlem yoksa durur | Saat başı tetikleyici etkinlik üretir; gerekirse panelden "Restore" |
| Vercel 60 sn fonksiyon sınırı | Çok sayıda yeni karne tek seferde alınamaz | Çalışma başına 4 karne, kalanı saat başı devam |

## Aylık maliyet

| Kalem | Plan | Kullanım (tahmini) | Maliyet |
|---|---|---|---|
| Vercel | Hobby | Ayda ~720 zamanlayıcı çağrısı + gezinme; sınırların çok altında | 0 ₺ |
| Supabase | Free | DB < 50 MB, karneler ~25 MB/yıl (1 GB sınırı), pg_cron/pg_net/Vault dahil | 0 ₺ |
| Web Push | Tarayıcı push servisleri | Haftada birkaç bildirim | 0 ₺ |
| Kurum portalı | Öğrenci hesabı | Günde birkaç istek | 0 ₺ |
| **Toplam** | | | **0 ₺/ay** |

**Ücretli olabilecekler (onay gerekir):**
- **WhatsApp bildirimi:** Meta Cloud API ya da Twilio; konuşma/mesaj başına ücret ve işletme doğrulaması.
- **Supabase Pro ($25/ay):** Duraklatmasız çalışma, günlük yedek, nokta geri yükleme.
- **Vercel Pro ($20/ay):** Daha uzun fonksiyon süresi; ticari kullanım.
- **Alan adı:** Yıllık birkaç yüz ₺.
- **Sentry:** Ücretsiz katman yeterli (isteğe bağlı).

## Sıradaki işler

1. **Faz 4 kalanı:** tahmini YKS puan bandı (kullanıcı isteğiyle beklemede).
2. **Karne biçimleri:** Yalnızca AYT'nin girildiği karne ve EA/SÖZ öğrencisinin karnesi gelince derleme eklenmeli.
3. **Bildirim kanalları (G3):** E-posta (Resend ücretsiz) ya da WhatsApp (ücretli), kullanıcı isterse.
4. **Geri yükleme provası:** İlk yedekle `veri-yonetimi.md` prosedürü.

## Açık sorular

- Karnedeki "ORT" sütunu genel mi, kurum ortalaması mı? Karnede yazmıyor; Edesis "sınav ortalaması" diyor. 12 TYT karnesinde net−ORT farkı genel (ρ 0,90) ve kurum (ρ 0,94) yüzdelikleriyle benzer ilişkili, ayırt edilemedi. Arayüz "deneme ortalaması" der; kesin bilgi kurumdan öğrenilebilir.
- 2027 YKS tarihi ÖSYM'ce açıklanınca Ayarlar'dan girilmeli (şimdilik tahmini).
