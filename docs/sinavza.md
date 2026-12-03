# Faz 2 araştırması: Sinavza (Edesis) öğrenci portalından otomatik sonuç çekme

Tarih: 03.12.2026. Yöntem: Kullanıcının kendi öğrenci hesabıyla **yalnızca okuma**. Tek giriş denemesi yapıldı; portalda hiçbir şey değiştirilmedi, gönderilmedi ya da silinmedi. Bu belgede kimlik bilgisi, öğrenci adı, sınav sonucu ve dosya adresi yer almaz.

## Özet

| Soru | Cevap |
|---|---|
| Portal kimin? | Sinavza, **Edesis**'in kurum markalı arayüzü (ASP.NET Zero / ABP). Kurum: `ebkurs`, tenant 3550. API: `https://ebkurs.api.sinavza.com` (arkada `ebkurs.api.edesis.com`). |
| Giriş | `POST /api/TokenAuth/Authenticate` + `Abp.TenantId: 3550` başlığı. Kullanıcı adı + parola. **Captcha yok, 2FA kapalı.** |
| Token | Erişim tokenı 24 saat, yenileme tokenı 30 gün (`/api/TokenAuth/RefreshTokenSecure`). |
| Kilitlenme | 10 hatalı denemeden sonra hesap 30 sn kilitlenir. Senkron hatalı parolada **bir kez denemeli ve durmalı**. |
| Sınav listesi | `GET /api/services/app/OgrenciPortal/GetSinavListesi?donemId=…`: tarih, sınav adı, tür (TYT/AYT), toplam net, puanlar, 8 sıralama türü (genel, kurum, şube, sınıf, ÖSYM yıllık eşdeğerleri), rapor dosyaları. |
| Sınav ayrıntısı | `GET /api/services/app/OgrenciPortal/GetSinavDetay?sinavId=…`: ders ders D/Y/B/net. Geometri Matematik'e katılı; **konu/soru verisi yok**. |
| Dönem | `GET /api/services/app/Donems/GetDefaultDonem` |
| Karne PDF | Liste yanıtındaki `raporlar[].fileUrl` (kod 102: "Konu analizli karne", 2 sayfa). Edesis PDF'inin aynısı. |
| Veli portalı | `VeliPortal/*` uçları var ama **"Veli Modülü" izni** gerekiyor; öğrenci hesabına kapalı (403). |
| Resmi bağlantı | `OgrenciBaglantilari/*` (GetConsentInfo, Grant, Revoke, CreateAuthorizeTicket): `clientId` + `scopes` ile öğrencinin dış uygulamaya **açık rızayla** erişim verdiği OAuth benzeri bir mekanizma. Hesapta bağlı uygulama yok. Kullanmak için Edesis'ten `clientId` gerekir. |

## Mevcut ayrıştırıcıyla uyum (gerçek karnelerle)

| Örnek | Sonuç |
|---|---|
| 3 TYT karnesi (kod 102) | `edesis-tyt-v1` şablonuyla **uyarısız** okundu: 120/120 soru konu etiketli, sıralamalar ve geçmiş tablosu tam. Netler portal JSON'uyla birebir aynı. |
| En yeni TYT karnesi | Sınav **adı boş geldi**; ayrıştırıcıda küçük düzeltme gerekli. |
| AYT karnesi (kod 102) | **Okunamadı** ("tanınan şablona uymuyor"). AYT şablonu eklenmeli. Bu, denetimdeki "AYT doğrulanmadı" maddesinin gerçek örnekle teyidi. |
| JSON soru sayısı | JSON 125 diyor, PDF 120. JSON tek kaynak olarak kullanılmamalı. |

## Riskler ve hukuki durum

- **Resmi API değil.** Kullanılan uçlar portalın kendi web arayüzünün çağrılarıdır. Kullanım koşullarında otomasyonun açıkça yasaklanıp yasaklanmadığı doğrulanamadı. Edesis arayüzü değiştirirse senkron bozulur; ayrıştırıcıdaki "bilinmeyen şablon" uyarısı ve senkron hata bildirimi bunu yakalar.
- **Kimlik bilgisi = TC kimlik numarası.** Kullanıcı adı TC numarası ve parola varsayılan. Senkron için parolanın değiştirilmesi ve sunucuda şifreli saklanması şart.
- **Karne dosyaları herkese açık CDN'de.** Adreste oturum anahtarı yok; bağlantıyı bilen herkes karneyi indirebilir. Bu Edesis tarafının riski. Bizim tarafımızda bu adresler hiçbir log'a, bildirime ya da veritabanına yazılmaz.
- **KVKK.** Veri öğrencinin kendisine ait ve kendi hesabıyla, kendi uygulamasına taşınıyor. Üçüncü tarafa gönderim yok. Yine de en temiz yol kurumdan ya da Edesis'ten izin almak.
- **Yük.** Günde bir kez, birkaç istek. Portal için ihmal edilebilir.

## Önerilen mimari (G2 onayından sonra)

1. **`lib/sources/types.ts`:** Kaynaktan bağımsız arayüz: `listExams()`, `fetchReport(id)`.
   **`lib/sources/sinavza.ts`:** Düz `fetch`; tarayıcı otomasyonu gerekmiyor (captcha yok).
2. **Akış:** Günde bir kez (pg_cron 20.00) giriş → dönem → sınav listesi. Daha önce görülmemiş sınav için:
   - Karne PDF'i indirilir ve mevcut `createImportFromPdf` akışına girer; aynı dosya checksum ile atlanır.
   - Netler portal JSON'uyla çapraz kontrol edilir.
   - PDF okunamazsa (AYT) JSON'dan ders bazlı taslak oluşturulur.
   - Sonuç **asla otomatik kaydedilmez**: "Onay bekliyor" kuyruğuna düşer ve "Yeni sonuç geldi, kontrol et" bildirimi gider.
3. **Kimlik bilgisi:** Supabase Vault'ta şifreli. Yalnızca `service_role` okuyabilir. Ayarlar'dan girilir ve silinir; hiçbir log'a yazılmaz. Hatalı parolada tek deneme, senkron durur, sahibine bildirim gider.
4. **Ön koşul:** Ayrıştırıcıya AYT şablonu ve TYT ad düzeltmesi (bu karnelerle test edilir; karneler repoya girmez, anonim JSON fixture'a dönüştürülür).
5. **Plan B:** Bağlantı bozulursa ya da izin alınamazsa: PWA paylaşım hedefi (var), ayrıca kurumdan veli hesabı ya da Edesis'ten resmi `clientId`.

## Açık sorular (kullanıcıya)

- Otomatik çekmeye geçilsin mi, yoksa önce kurumdan ya da Edesis'ten izin mi istensin?
- Kimlik bilgisi Vault'ta (Ayarlar'dan yönetilir) mı, yalnızca Vercel ortam değişkeninde mi tutulsun?
- Senkron saati (öneri: her gün 20.00, Türkiye saati).
