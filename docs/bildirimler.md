# Bildirimler

Faz 3'ün ilk kanalı **Web Push**. Ücretsizdir; üçüncü taraf hesap gerektirmez. E-posta şimdilik yok (karar: 03.12.2026). WhatsApp ileride, ücretli servis onayıyla (G3).

## Ne zaman bildirim gelir?

| Olay | Ne zaman | Metin örneği |
|---|---|---|
| Yeni sonuç | Sınav kaydedilince, hemen | "Yeni TYT sonucu: 72,50 net, öncekine göre ▲ 3,25, 8.000. sıra (▲ 1.000)" |
| Rekor | En az 3 önceki denemeyi geçen sonuç | "TYT rekoru: 72,50 net ile şimdiye kadarki en iyi TYT sonucu." |
| Üst üste düşüş | Aynı türde üst üste 3 düşüş | Yumuşak dil: "bu çok olağan, konulara birlikte bakalım" |
| Haftalık özet | Pazar 20.00 sonrası | "Bu hafta 2 deneme, TYT 70,00, plan 4/6." |
| Plan hatırlatması | Perşembe 19.00 sonrası, planın yarısı bitmediyse | "6 görevden 2 tanesi tamamlandı…" |
| Kurumdan yeni sonuç | Otomatik çekme yeni karne aldığında | "Yeni deneme sonucu geldi: kontrol edip kaydedin" |
| Portala bağlanılamadı | Portal kimlik bilgisini reddettiğinde (her zaman açık) | "Otomatik çekme durduruldu; Ayarlar'dan güncelleyin" |

Geçmiş tarihli bir deneme sonradan eklenirse yalnızca "Yeni sonuç" bildirimi gelir. Bu durumda karşılaştırma, rekor ya da düşüş üretilmez.

## Gizlilik

- Bildirimde öğrencinin adı, numarası, kurumu yer almaz. Yalnızca sınav türü, net, sıra ve uygulama içi bağlantı bulunur.
- İçerik Web Push standardıyla **uçtan uca şifrelenir**. Push servisi (Google FCM, Apple, Mozilla) metni göremez.
- Kuyrukta (`notification_outbox`) yalnızca bildirim metni tutulur.
- "Tüm verileri sil" tercihleri, kuyruğu ve cihaz kayıtlarını da siler.

## Nasıl çalışır?

```
sınav kaydı ──after()──► kuyruğa yaz (idempotency_key) ──► hemen gönder
                                                          │
pg_cron (saat başı :05) ─► pg_net ─► POST /api/cron/notify ┘ haftalık özet + plan + yeniden deneme
```

- **Kuyruk:** `notification_outbox`.
  - Aynı olay anahtarı ikinci kez eklenemez. Haftalık özet `weekly-<hafta>` anahtarıyla haftada bir kez üretilir.
  - Her satır göndermeden önce koşullu güncellemeyle üstlenilir; aynı anda çalışan iki gönderim aynı bildirimi iki kez yollamaz.
- **Yeniden deneme:** 5, 10, 20, 40 dakika arayla; 5 denemeden sonra `failed`. Cihaz aboneliği geçersizse (404/410) abonelik silinir.
- **Sessiz saatler:** Varsayılan 22.00–08.00, Türkiye saati. Bu aralıktaki bildirim, aralık bitince gönderilir.
- **Tercihler:** Ayarlar → Bildirimler. Olay bazında aç/kapat, sessiz saatler, kayıtlı cihazlar ve cihaz çıkarma. Ayrıca "Deneme bildirimi gönder" butonu.
- **Cihazlar:** Tek hesap modeli olduğundan hesaba giren her aile üyesi kendi telefonunda bildirimi ayrıca açar.

## iPhone / iPad

iOS'ta Web Push yalnızca **ana ekrana eklenmiş** uygulamada çalışır (iOS 16.4+):

1. Safari'de Paylaş → Ana Ekrana Ekle.
2. Uygulamayı ana ekrandaki simgeden açın.
3. Ayarlar → Bildirimler → "Bu cihazda bildirimleri aç".

Ayarlar ekranı Safari'de açıldığında bu adımları kendisi gösterir.

## Kurulum (bir kez)

| Değişken | Nerede | Not |
|---|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Vercel + `.env.local` | `node -e "console.log(require('web-push').generateVAPIDKeys())"` |
| `VAPID_PRIVATE_KEY` | Vercel + `.env.local` | Gizli |
| `VAPID_SUBJECT` | Vercel + `.env.local` | `mailto:` adresi |
| `SUPABASE_SECRET_KEY` | Vercel + `.env.local` | Supabase → Project Settings → API Keys → Secret. Gizli; yalnızca sunucu |
| `CRON_SECRET` | Vercel + `.env.local` + Supabase Vault | En az 32 karakter, ör. `openssl rand -hex 32` |

Supabase Vault'a (SQL Editor) bir kez yazılır; migration bu iki sırrı okur:

```sql
select vault.create_secret('https://<site>/api/cron/notify', 'notify_drain_url');
select vault.create_secret('<CRON_SECRET ile aynı>', 'cron_secret');
```

Değişkenler eksikse uygulama çalışmaya devam eder; yalnızca bildirim gönderilmez ve Ayarlar'daki buton kapalı kalır.

## Maliyet

Web Push, Supabase pg_cron/pg_net ve Vercel fonksiyon çağrıları ücretsiz katmanda kalır. Saat başı bir çağrı ayda yaklaşık 720 istek eder.
