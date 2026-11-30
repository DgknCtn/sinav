# Denetim raporu (v2 öncesi)

_Tarih: 2026-11-30 · Kapsam: canlı sürüm https://sinav-steel.vercel.app (commit `cdcc70e`) · Kod değişikliği yapılmadı._

Ölçümler, gerçek hesaptan RLS ile yalıtılmış `e2e-test@…` kullanıcısıyla yapıldı. Bu kullanıcıya demo veri yüklendi:
11 deneme (8 TYT, 3 AYT), 1.200 soru satırı, 18 öneri ve 1 hedef. Gerçek hesap (1 profil, 6 sınav) okunmadı ve değiştirilmedi.

## Özet

| Alan | Durum | En önemli bulgu |
|---|---|---|
| Akış | ✅ Çalışıyor | Canlıda 22/22 Playwright senaryosu geçti (masaüstü + mobil). Gerçek PDF yolu test edilemiyor: örnek PDF yok. |
| Ayrıştırıcı | ⚠️ Kırılgan | Tek şablon, tek örnek; örnek repoda olmadığı için CI ayrıştırıcıyı hiç test etmiyor. AYT doğrulanmadı. |
| Güvenlik | ⚠️ 1 orta risk | Giriş sunucuda yapıldığı için Supabase hız sınırı **tek bir ortak IP'ye** uygulanıyor. |
| Performans | ✅ İyi | Mobil Lighthouse 90–98. Genel bakışta LCP 3,5 sn. Grafik kütüphanesi grafiksiz sayfalara da iniyor. |
| UX | ❌ Ana sorun | İlk ekran "durum nasıl?" sorusuna cevap vermiyor. Görünüm jenerik, menü kalabalık, bilgi yoğun. |

## 1. Akış testi

| Adım | Sonuç | Süre (canlı) | Not |
|---|---|---|---|
| Giriş | ✅ | ~1 sn | Hatalı API anahtarı daha önce "parola hatalı" diye görünüyordu; `cdcc70e` ile ayrıştırıldı. |
| PDF yükleme | ⚠️ kısmi | — | Geçersiz dosya doğru mesajla reddediliyor. Gerçek PDF yolu örnek dosya olmadan denenemedi. |
| Elle giriş → doğrulama → kayıt | ✅ | 9 sn (senaryo) | Tutarlılık kontrolleri anlık çalışıyor. |
| Genel bakış | ✅ | TTFB ~200 ms, tamamı ~450 ms | |
| Plan / öneri | ✅ | | Görev tamamlanınca bağlı öneri de kapanıyor. |
| Veli raporu (PDF) | ✅ | 0,7–0,95 sn | Türkçe karakterler ve sayfa numarası doğru. |
| Sınav silme (onaylı) | ✅ | | |

Sunucu süreleri (3 ölçümün aralığı, oturumlu, `fra1 → dub1`):

- Sayfalarda ilk bayt (TTFB) 196–500 ms, sayfanın tamamı 280–700 ms.
- `/api/reports` 650–950 ms.

**Kafa karıştıran noktalar**

- "Net" terimi hiçbir yerde açıklanmıyor.
- Ana karttaki "son deneme" o an hangisi en yeniyse onu gösteriyor (genelde AYT). Aile için öncelikli olan TYT kayboluyor.
- "Özet kayıt", "Elle" ve "PDF" kaynak rozetleri teknik.
- Öneri gerekçeleri uzun ve birbirinin aynısı ("Son 5 denemede bu konudaki … sorunun …").

## 2. PDF ayrıştırıcı sağlamlığı

**İyi tarafı**

- Bilinmeyen şablonda (`DERSANALIZI` başlığı yoksa) açık bir mesaj gösteriliyor: "Bu PDF tanınan Edesis sonuç şablonuna uymuyor. Alanları elle doldurabilirsiniz."
- Eksik bölüm, tanınmayan ders etiketi, konu analizi bulunamaması ve AYT durumları ayrı ayrı uyarı veriyor.
- Sütun kayması değerleri yanlış hücreye düşürürse, D+Y+B=Soru ve grup toplamı kontrolleri bunu **hata** olarak yakalıyor ve kayıt engelleniyor.
- Kayıt asla onaysız yapılmıyor.

**Risk**

- **Tek örnek:** Yalnızca 1 altın PDF var (MİKROORİJİNAL TYT-1, tek yayın) ve kişisel veri içerdiği için repoda değil. 16 test CI'da her zaman atlanıyor. Yani şablona dokunan bir değişiklik sessizce bozulabilir.
- **Konu satırlarında kayma:** Konu satırları kayarsa yalnızca uyarı çıkıyor ("konu analizindeki sonuçlar … uyuşmuyor"); kayıt engellenmiyor ve yanlış konu verisi kaydedilebilir.
- **Sütun eşleştirme toleransı:** `nearestColumn` için ±25 pt; farklı bir yayın düzeninde yanlış sütun seçilebilir.
- **AYT:** Hiç gerçek PDF ile doğrulanmadı.
- **Edesis HTML/JSON:** Portal JSON veri sunuyorsa (Faz 2), PDF'e bağımlılık azaltılabilir.

**Öneri**

- Örnek PDF gelince anonimleştirilmiş `PageText` JSON fixture'ları oluşturulmalı (CI'da çalışır).
- Konu analizi uyuşmazlığı, kullanıcıya "konu verisini kaydetme" seçeneği sunan bir hataya dönüştürülmeli.
- Her yeni yayın/şablon için ayrı bir altın test eklenmeli.

## 3. Güvenlik

| Kontrol | Sonuç |
|---|---|
| RLS | Tüm tablolarda açık. Erişim `owns_profile`/`owns_exam` (security definer, `search_path=''`) ile sınırlı. `anon` rolünün tablolara erişimi yok. Düzeltme geçmişi değiştirilemez. |
| Storage | `exam-pdfs` özel. Okuma, yazma ve silme yalnızca kullanıcının klasöründe; güncelleme politikası yok; 4 MB sınırı ve yalnızca `application/pdf`. İndirme 60 sn'lik imzalı URL ile. |
| Server action / API | 20 yetkili action'ın hepsi `requireProfile`/`requireUser` ile korunuyor. Oturumsuz çalışanlar yalnızca giriş, parola sıfırlama, parola güncelleme (geçerli kurtarma oturumu gerekir) ve çıkış. Tüm API uçları oturumsuz istekte 401 dönüyor (canlıda doğrulandı). |
| CDN önbelleği | Oturumlu sayfalar `x-vercel-cache: HIT` dönüyor; bu yalnızca PPR'nin statik kabuğu. Oturumsuz ve geçersiz çerezli istekler önbelleğe ulaşmadan proxy'de 307 ile girişe gidiyor; yanıtta kullanıcı verisi yok (doğrulandı). |
| Başlıklar | CSP (`frame-ancestors 'none'`, `object-src 'none'`), HSTS, nosniff, `X-Frame-Options: DENY`, COOP, noindex. CSP'de script için `'unsafe-inline'` var (PPR ile nonce uyumsuz); dış script kaynağı yok. |
| **Hız sınırı** | ⚠️ **Orta risk:** Giriş server action ile yapılıyor, Supabase her denemeyi Vercel'in IP'sinden görüyor. IP başına sınır (5 dakikada 30) tüm aile ve saldırgan için **ortak**. Saldırgan herkesi kilitleyebilir, kaba kuvvete karşı da kişi bazlı koruma yok. Uygulama içinde hız sınırı yok, Vercel Firewall kuralı tanımlı değil. |
| Oturum | JWT 1 saat; refresh token rotasyonu açık; oturum süresi sınırsız (`sessions_timebox=0`). Kaybolan bir telefonda oturum açık kalır; "tüm cihazlardan çıkış" seçeneği yok. |
| Parola | En az 10 karakter, güvenli parola değişikliği açık. Sızdırılmış parola (HIBP) kontrolü kapalı; bu bir Pro özelliği. |
| E-posta | Özel SMTP yok. Supabase'in kendi servisi saatte 2 e-posta gönderiyor ve yalnızca ekip üyelerine ulaşıyor. Bildirim fazında yetmez. |

## 4. Performans (mobil Lighthouse 13.5, canlı, oturumlu)

| Sayfa | Perf | Erişilebilirlik | En iyi uyg. | FCP | LCP | TBT | CLS | Script (sıkıştırılmış) |
|---|---|---|---|---|---|---|---|---|
| /login | 98 | 100 | 100 | 1,0 sn | 2,5 sn | 40 ms | 0 | 192 KB |
| / (genel bakış) | 90 | 100 | 100 | 1,0 sn | **3,5 sn** | 120 ms | 0 | 362 KB |
| /exams | 95 | 100 | 100 | 1,0 sn | 2,9 sn | 10 ms | 0 | 357 KB |
| /topics | 94 | 100 | 100 | 1,1 sn | 3,0 sn | 40 ms | 0 | 359 KB |
| /plan | 95 | 100 | 100 | 1,2 sn | 2,8 sn | 30 ms | 0 | 355 KB |

- **Recharts:** Yaklaşık 112 KB (sıkıştırılmış), grafiği olmayan Sınavlar, Konular ve Plan sayfalarında da indiriliyor. Sebep, menü bağlantılarının genel bakışı önceden yüklemesi (prefetch). Açılışı engellemiyor ama mobil veriyi harcıyor. Çözüm: grafikleri `next/dynamic` ile ayrı parçaya almak.
- **react-pdf:** Tarayıcıya hiç gitmiyor (doğrulandı).
- **Genel bakış LCP 3,5 sn:** En büyük öğe büyük net sayısı; sunucu verisi akışla geliyor. İlk ekranı sadeleştirmek ve kritik veriyi önce akıtmak LCP'yi düşürür.
- **Sorgular:** Genel bakış 5 sorguyu paralel çalıştırıyor. `loadExamsWithSubjects` (tüm sınavlar ve ders sonuçları) 6 sayfada tekrar ediliyor. Yüzlerce sınava kadar sorun değil; istek başına `cache()` ile tekilleştirilebilir.
- **PWA:** Manifest ve ikon var; service worker yok, çevrimdışı çalışmıyor, Web Share Target yok.

## 5. UX sorunları (390×844, canlı ekran görüntüleri)

**Genel**

1. **Jenerik görünüm:** Her içerik aynı köşe yarıçaplı beyaz kartlarda; renk yalnızca butonlarda. Marka karakteri yok.
2. **Tekrarlanan başlıklar:** Üstte "Sınav Takip" başlığı, altında her sayfada büyük bir sayfa başlığı ve iki satır açıklama var. İlk ekranın yaklaşık %25'i başlıklara gidiyor.
3. **Menü kalabalık:** Masaüstünde 7, mobilde 4 öğe artı "Diğer" altında 3 öğe. Konular, Dersler ve Hedefler aynı soruya ("neye çalışmalı, hedefe ne kadar kaldı") ayrı sayfalarda cevap veriyor.
4. **Çift "Ekle":** Hem ana karttaki buton hem alt menüdeki "+" aynı işi yapıyor.

**Sayfalar**

5. **Giriş:** Ekranın üst yarısı boş, marka küçük gri bir yazı. Aile için "kimin uygulaması" hissi yok.
6. **Genel bakış:**
   - Ana kart tek bir denemeyi (son eklenen tür) gösteriyor; TYT ve AYT birlikte görünmüyor.
   - **Gidişat** (yükseliyor / sabit / düşüyor) göstergesi yok; sıralama değişimi ve "net"in açıklaması yok.
   - "Raporu indir" ilk ekranda değil.
   - Filtre çubuğu göstergelerin önünde. Göstergeler 2×4 kart; ilk ekranda yalnızca 2'si görünüyor.
   - "Öne çıkanlar" ve trend grafiği 3–4 ekran aşağıda.
7. **Sınavlar:**
   - Karşılaştırma onay kutusu sütunu her kartta sürekli yer kaplıyor (ayrı bir "karşılaştır" modu olmalı).
   - "Elle" ve "PDF" rozetleri gürültü yaratıyor.
   - 4 ders neti etiket halinde, okunması zor.
8. **Sınav ayrıntısı:** Gösterge kartları (Doğru 84 / Yanlış 19 / Boş 17 / Puan —) bilgi değeri düşük. Boş "Puan —" kartı yer kaplıyor.
9. **Konular:**
   - Öneri gerekçeleri 3–4 satır ve şablon cümleler.
   - Her önerinin altında iki tam boy buton; ilk ekranda yalnızca 2 öneri görünüyor.
   - Konu performansı tablosu mobilde uzun bir liste.
10. **Dersler:** Her ders için iki grafik; mobilde çok uzun bir sayfa. Grafikler küçük ve aralık seçici yok.
11. **Hedefler:** Üniversite hedefi kartı 4 gösterge ve açıklama metniyle yoğun. Ders hedefi formu sayfanın altında.
12. **Plan:** Boş durum iyi. Görev ekleme formu her zaman açık; mobilde "görev ekle" bir alt panel olmalı.
13. **Yükleme:**
    - Telefonda anlamsız olan "sürükleyip bırakın" alanı büyük yer kaplıyor.
    - "Elle giriş" ilk ekranın altında.
    - Paylaş menüsünden gönderme yolu yok.
14. **Doğrulama:** Mobilde ders kartları uzun bir form. Özet, düzeltme ve uyarılar tek akışta; adım adım değil. PDF önizlemesi yalnızca yeni sekmede açılıyor.
15. **Grafikler:**
    - Eksenlerde fazla etiket var; tarih kısaltmaları (06.09) aileye anlamsız geliyor.
    - Aralık seçici yok; eski denemeler biriktikçe grafik sıkışacak.
16. **Dil:** Kural, yüzdelik ve ÖSYM eşdeğeri gibi terimler açıklamasız. Aile için sade bir özet dili yok.

## 6. Öncelik önerisi

| # | İş | Neden | Faz |
|---|---|---|---|
| 1 | **Özet ilk ekranı = aile görünümü** (TYT/AYT son deneme kartları, gidişat, sıralama değişimi, tek cümlelik içgörü, hedefe uzaklık, plan yüzdesi, "Raporu indir") | Ana şikâyet; en yüksek etki | 1 |
| 2 | **Görsel kimlik ve 4 sekmeli bilgi mimarisi** (Özet · Sınavlar · Ekle · Plan · Daha fazla; Konular, Dersler ve Hedefler tek "Analiz" sayfasında) | Jenerik görünüm ve kalabalık menü | 1 |
| 3 | **Giriş hız sınırı** (girişi tarayıcıdan Supabase'e taşımak; IP başına sınır gerçek kullanıcıya uygulanır) ve "tüm cihazlardan çıkış" | Tek orta güvenlik riski; küçük iş | 1 (başında) |
| 4 | **Mobil yükleme:** Web Share Target, adım adım doğrulama, PDF önizlemesi alt panelde, gerçek PWA (service worker, çevrimdışı son veriler) | Ailenin asıl kullanım yolu telefon | 1 |
| 5 | **Grafikler:** aralık seçici, az etiket, `next/dynamic` ile ayrı parça (−112 KB) | Okunurluk ve performans | 1 |
| 6 | **Ayrıştırıcı regresyon fixture'ları** (örnek PDF gerekli) | Sessiz hata riski | PDF gelince |
| 7 | **Sinavza otomatik çekme araştırması** (veli portalı uçları mevcut: `VeliPortal/GetSinavListesi`) | Elle indirme yükünü kaldırır | 2 |
| 8 | **Bildirimler** (Web Push → e-posta → WhatsApp) ve ölçeklenebilir e-posta | Aile takibi | 3 |
| 9 | Yeni analizler (ısı haritası → zaman yönetimi → paylaşılabilir rapor linki → tahmini puan bandı → takvim) | Değer, mevcut veriye dayanıyor | 4 |

**Kullanıcı kararı bekleyen noktalar**

- Yukarıdaki sıralamanın onayı.
- Faz 1 başında tasarım yönü seçimi (`docs/tasarim.md`).
- Faz 2 için Sinavza giriş bilgilerine nasıl erişileceği: `.env.local`'a yazılması mı, yoksa tarayıcıdan dışa aktarılmış bir HAR dosyası mı?
