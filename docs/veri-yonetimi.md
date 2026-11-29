# Veri yönetimi, yedekleme ve silme

Bu belge PRD §10.3 ve MVP tamamlanma tanımının 14. maddesini karşılar.

## Nerede ne saklanıyor?

| Veri | Konum | Not |
|---|---|---|
| Öğrenci profili, sınavlar, ders ve soru sonuçları, konular, hedefler, öneriler, düzeltme geçmişi | Supabase Postgres (`public` şeması) | Tüm tablolarda RLS açık; erişim `student_profiles.owner_user_id = auth.uid()` ile sınırlı |
| Yüklenen PDF dosyaları | Supabase Storage, özel `exam-pdfs` bucket'ı, `<user_id>/<document_id>.pdf` | Herkese açık bağlantı yok; indirme 60 sn'lik imzalı URL ile |
| İçe aktarma ara sonuçları (`import_jobs.extracted_data`) | Postgres | Öğrenci adı/numarası içerir; onaylanan işlerde **30 gün** sonra, onaylanmadan bırakılan işlerde oluşturulduktan **30 gün** sonra her gece 03:17'de çalışan `pg_cron` işi (`purge_stale_import_data`) ile `NULL` yapılır. 30 günden eski onaylanmamış işler bir sonraki yüklemede PDF'leriyle birlikte iptal edilir |
| Oturum | Supabase Auth çerezleri | Çıkışta sonlandırılır |
| Uygulama logları | Barındırma platformu | Yalnızca olay adı ve teknik sayılar; PDF metni, ad, parola tutulmaz (`lib/telemetry.ts`) |

## Silme işlemlerinin etkisi

| İşlem | Silinenler | Kalanlar |
|---|---|---|
| **Sınavı sil** (sınav ayrıntısı → Sınavı sil) | Sınav, ders sonuçları, soru sonuçları, düzeltme geçmişi; seçilirse PDF dosyası ve kaydı | PDF silinmeyi seçilmediyse dosya ve `uploaded_documents` kaydı (sınav bağlantısı `NULL`); konu kataloğu |
| **İçe aktarmayı iptal et** | Bağlanmamış PDF dosyası, belge kaydı, içe aktarma işi | — |
| **Konuları birleştir** | Kaynak konu (sonuçları hedef konuya taşınır) | Kaynak adı hedefin `aliases` listesine eklenir |
| **Tüm verilerimi sil** (Ayarlar) | Profil ve ona bağlı her şey (cascade), kullanıcının tüm PDF dosyaları | Supabase Auth kullanıcısı (giriş hesabı) |
| **Hesabı tamamen kapat** | Yönetici Supabase panelinde *Authentication → Users → Delete user* yapar; `auth.users` silinince profiller ve belgeler cascade ile silinir | Storage dosyaları için önce "Tüm verilerimi sil" çalıştırılmalıdır |

Yedekler: Supabase'in otomatik günlük yedekleri silinen veriyi yedek saklama süresi boyunca (plan bazında 7 güne kadar) içerebilir. Silme talebinden sonra bu sürenin dolması beklenir.

## Yedekleme

0. **Otomatik haftalık yedek (önerilen):** `.github/workflows/backup.yml` her pazartesi şema, veri ve rollerin dökümünü
   alır, AES-256 ile şifreler ve 35 gün saklanan bir GitHub artifact'ı olarak yükler. GitHub → Settings → Secrets'a
   `SUPABASE_DB_URL` (Supabase → Database → Connection string) ve `BACKUP_PASSPHRASE` eklenmelidir. İndirilen yedeği açmak:
   ```bash
   gpg --decrypt sinav-yedek-YYYY-AA-GG.tar.gz.gpg | tar -xzf -   # backup/schema.sql, data.sql, roles.sql
   ```
   PDF dosyaları bu yedeğe dahil değildir (aşağıdaki 3. madde).
1. **Uygulama içi dışa aktarma:** Ayarlar → *Tüm verilerimi indir (JSON)* (`GET /api/export`). PDF içerikleri dahil değildir.
2. **Veritabanı yedeği (yönetici):**
   ```bash
   npx supabase db dump --linked -f backup/schema.sql
   npx supabase db dump --linked --data-only -f backup/data.sql
   ```
3. **PDF dosyaları (yönetici):** Supabase panelinde Storage → `exam-pdfs` veya S3 uyumlu istemciyle klasör olarak indirilir.

Yedek dosyaları kişisel veri içerir; şifreli bir diskte, erişimi kısıtlı tutun ve git'e eklemeyin (`/backup` klasörünü `.gitignore`'a ekleyin).

## Geri yükleme denemesi

1. Boş bir Supabase projesi açın, `npx supabase link --project-ref <yeni>` ile bağlayın.
2. `npm run db:push` ile şemayı kurun (migration'lar), ardından `psql "$DB_URL" -f backup/data.sql` ile veriyi yükleyin.
3. Auth kullanıcısını aynı UUID ile yeniden oluşturun **veya** `student_profiles.owner_user_id` ve `uploaded_documents.owner_user_id` değerlerini yeni kullanıcının kimliğiyle güncelleyin; PDF'leri `<yeni_user_id>/…` yoluna kopyalayıp `storage_key` alanını güncelleyin.
4. Uygulamaya giriş yapıp sınav sayısını, son sınav netini ve bir PDF indirmesini kontrol edin.

Bu prosedür beta öncesinde bir kez uçtan uca denenmelidir. **Durum (29.11.2026):** henüz denenmedi — yerel
makinede `pg_dump`/Docker olmadığından döküm alınamadı; ilk otomatik yedek artifact'ı ile yapılmalıdır.

## KVKK notu

Uygulama tek bir aile tarafından kişisel amaçla kullanılır; yine de öğrenci adı, numarası ve sınav sonuçları kişisel veridir. Barındırma bölgesi (Supabase proje bölgesi) ve aydınlatma yükümlülükleri, gerçek kullanım düzenine göre ayrıca değerlendirilmelidir.
