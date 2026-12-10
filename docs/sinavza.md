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

## Karar ve uygulama (G2, 03.12.2026)

Kullanıcı otomatik çekmeyi ve kimlik bilgisinin Vault'ta tutulmasını onayladı.

- **Ayrıştırıcı (edesis-1.1.0):**
  - Birleşik TYT+AYT karnesi, iptal edilen sorular ("İPTAL", herkese doğru, konusuz) ve iki satıra bölünen sınav adı destekleniyor.
  - Dönemdeki 13 gerçek karnenin hepsi uyarısız; netler portalınkiyle aynı.
  - Gerçek karneler yalnızca `tests/fixtures/private/` içinde (git dışı). Repoda uydurma sayılarla sentetik testler var.
- **Veri:**
  - `source_connections`: durum, son çalışma, maskeli kullanıcı adı, Vault kimliği.
  - `source_items`: görülen sınavlar.
  - Kimlik bilgisi `save_source_credentials` ile Vault'a yazılır; `get_source_credentials` yalnızca `service_role`'e açıktır.
  - Bağlantı hangi yoldan silinirse silinsin bir tetikleyici Vault'taki parolayı da siler.
- **Akış (`lib/sources/`):**
  - Ayarlar'da bağlanırken bilgiler portalda bir kez doğrulanır.
  - Saat başı tetikleyici günde üç kez (12.00, 16.00, 20.00) çalışır; iş kaldıysa saat başı devam eder. "Şimdi kontrol et" sonraki kontrol saatini engellemez.
  - Her çalışmada en fazla 4 karne işlenir. Uygulamada kayıtlı ya da onay bekleyen sınav atlanır.
  - Karne yalnızca `sinavzacdn.azureedge.net`'ten indirilir ve "Onay bekliyor" kuyruğuna düşer. Kurumun neti PDF'tekinden farklıysa uyarı eklenir.
  - "Yeni sonuç geldi" bildirimi gider; Özet ve Yeni Sınav Ekle sayfalarında "Onay bekleyen sonuçlar" listesi görünür.
  - Kimlik reddedilirse senkron durur (tekrar denenmez) ve sahibine bildirim gider.
- **Gerçek portalla deneme (E2E test hesabı):** 13 karne 4 çalışmada alındı (her biri 6–10 sn). AYT ve TYT örnekleri inceleme ekranından kaydedildi. Ardından test hesabı temizlendi; Vault'ta parola kalmadığı doğrulandı.

## Portal değişikliği (10.12.2026)

Edesis portalı sınav listesindeki `raporlar` alanını boş döndürmeye başladı; karne bağlantısı listede artık yok. Öğrenci panelindeki "Karne" düğmesi karneyi istek üzerine üretiyor:

```
POST /api/services/app/SinavRapor/CreateSinavRapor
{donemId, sinavId, code: [102], ogrenciIds: [], siniflar: [], viewName: "", raporTuru: 3, yeniRapor: false}
→ result: karne adresi (CDN) ya da null (henüz hazır değil)
```

Senkron bu akışı kullanıyor:
- Liste bağlantı verirse önce onu, vermezse üretilen karneyi alır.
- Karne hazır değilse sınav hata sayılmaz, sonraki kontrolde tekrar denenir; 21 günü geçerse bırakılır.
- Bu değişiklik yüzünden 08.12 ve 10.12 denemeleri çekilmemişti. Düzeltmeden sonra ikisi de geldi; şablonlar `edesis-tyt-v1` ve `edesis-tyt-ayt-v1`, netler portalla aynı.
