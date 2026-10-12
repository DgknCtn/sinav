# Sınav Takip ve Performans Analiz Platformu
## Ürün Gereksinimleri Dokümanı (PRD)

**Ürün adı:** Sınav Takip  
**Doküman sürümü:** 1.0  
**Durum:** İlk ürün taslağı — geliştirme öncesi doğrulama gerekli  
**Ürün tipi:** Özel erişimli web uygulaması  
**Hedef sınavlar:** TYT ve AYT  
**Birincil veri kaynağı:** Edesis üzerinden alınan metin tabanlı PDF sınav sonuçları  
**Birincil kullanıcılar:** Öğrenci ve öğrencinin performansını takip eden aile üyesi  
**Ürün yaklaşımı:** Önce güvenilir sonuç aktarımı ve performans takibi, ardından konu analizi ve çalışma önerileri

---

# 1. Ürün Vizyonu

Sınav Takip, üniversite sınavına hazırlanan bir öğrencinin TYT ve AYT deneme sonuçlarını tek bir yerde biriktiren, sınavlar arasındaki gelişimi ölçen, güçlü ve zayıf dersleri ortaya çıkaran ve çalışma önceliklerini belirlemeye yardımcı olan kişisel bir performans platformudur.

Mevcut durumda sınav sonuçları farklı tarihlerde alınan PDF dosyalarında bulunur. Sonuçların gelişimini anlamak için bu dosyaları tek tek açmak, değerleri karşılaştırmak ve önceki sınavları hatırlamak gerekir. Bu yaklaşım zaman alır, önemli eğilimlerin gözden kaçmasına neden olabilir ve öğrencinin hangi konulara öncelik vermesi gerektiğini netleştirmez.

Sınav Takip, PDF yükleme sürecini merkezi bir sonuç arşivine dönüştürür. Her sınavın verileri standart bir yapıya aktarılır; kullanıcı doğrulamasından sonra performans grafikleri, ders analizleri, hedef takibi ve tekrar önerileri oluşturulur.

## 1.1 Temel ürün vaadi

"Her deneme sonucunu kaydet, gelişimini gör, eksiklerini belirle ve bir sonraki çalışmanı daha bilinçli planla."

Ürün yalnızca bir raporlama aracı olmayacaktır. Zaman içinde öğrencinin performans geçmişini anlayan ve veriye dayalı çalışma öncelikleri sunan kişisel bir sınav takip sistemi olacaktır.

## 1.2 Ürün ilkeleri

- **Veri doğruluğu görsel zenginlikten önce gelir.** PDF'den yanlış okunan bir net, bütün analizleri yanıltabilir.
- **Her sonuç denetlenebilir olmalıdır.** Kullanıcı bir değerin hangi sınavdan ve hangi kayıttan geldiğini görebilmelidir.
- **Gerçek gelişim ile tek sınavlık dalgalanma ayrılmalıdır.** Tek bir yüksek veya düşük sonuç, kalıcı performans değişimi olarak sunulmamalıdır.
- **Öneriler ölçülü ve açıklanabilir olmalıdır.** Sistem bir konuyu neden önerdiğini kullanıcıya göstermelidir.
- **Hedefler esnek olmalıdır.** Hedef üniversite, bölüm veya sıralama değiştirildiğinde geçmiş sınav kayıtları korunmalıdır.
- **Kişisel veriler özel tutulmalıdır.** Uygulama varsayılan olarak herkese açık öğrenci profilleri oluşturmayacaktır.

---

# 2. Ürün Hedefleri ve Kapsam

## 2.1 İş hedefleri

1. Kullanıcının yeni bir deneme sonucunu sisteme aktarma süresini azaltmak.
2. Tüm deneme sonuçlarını tarih sıralı, aranabilir ve karşılaştırılabilir bir arşivde toplamak.
3. Ders ve konu bazlı performans eğilimlerini görünür hale getirmek.
4. Öğrencinin hedef sıralamasına yönelik ilerlemesini takip etmek.
5. Çalışma önceliklerini somut verilere dayandırmak.
6. Sonuçların manuel olarak tekrar tekrar tabloya işlenmesi ihtiyacını ortadan kaldırmak.

## 2.2 Kullanıcı hedefleri

- Yeni Edesis PDF'sini kolayca yüklemek.
- Sistem tarafından çıkarılan verileri doğrulayıp kaydetmek.
- TYT ve AYT performansını ayrı ayrı ve birlikte değerlendirmek.
- Netlerin zaman içinde nasıl değiştiğini görmek.
- Ders ve konu bazında güçlü ve zayıf alanları belirlemek.
- Hedef üniversite, bölüm ve sıralamayı kaydetmek.
- Önceki sınavlarla anlamlı karşılaştırmalar yapmak.
- Tekrar edilmesi gereken konular için uygulanabilir öneriler almak.

## 2.3 MVP kapsamı

MVP, temel kullanımın uçtan uca çalışmasını sağlayan ilk sürümdür.

### P0 — İlk sürümde zorunlu

- Güvenli giriş ve tek hesapla kullanım.
- Öğrenci profilinin oluşturulması.
- Edesis PDF dosyası yükleme.
- Metin tabanlı PDF'den veri çıkarma.
- Çıkarılan verileri inceleme ve düzeltme ekranı.
- TYT ve AYT sınav kayıtları.
- Sınav geçmişi ve ayrıntı sayfası.
- Toplam net ve ders bazlı performans grafikleri.
- Sınavlar arası karşılaştırma.
- Ders bazlı doğru, yanlış, boş ve net değerleri.
- Türkiye geneli sıralaması PDF'de varsa kaydetme.
- Hedef üniversite, bölüm ve hedef sıralama kaydı.
- PDF dosyasını ilgili sınav kaydıyla ilişkilendirme.
- Hatalı dosya, eksik veri ve mükerrer sınav kontrolü.
- Verilerin düzenlenmesi ve sınav kaydının silinmesi.
- Mobil ve masaüstü tarayıcılarla uyumlu arayüz.

### P1 — MVP sonrasında önerilen geliştirmeler

- Konu bazlı eksik analizi.
- Konu tekrar listesi ve önceliklendirme.
- Kişisel çalışma planı ve tamamlandı takibi.
- Sonuçlardan otomatik içgörü üretimi.
- Birden fazla hedef bölümün karşılaştırılması.
- Dönemsel PDF ve performans raporlarının dışa aktarılması.
- Hatırlatmalar ve çalışma takvimi.

### P2 — İleri aşama

- Yanlış yapılan soruların soru bazlı kaydı.
- Manuel yanlış nedeni etiketleme.
- Soruların görselleri veya soru kitapçığı verisiyle ilişkilendirilmesi.
- Deneme takvimi ve planlanan sınavların yönetimi.
- Gelişmiş tahmini sıralama modelleri.
- İleride farklı öğrencilerin ayrı profillerle yönetilmesi.

**Önemli kapsam kararı:** Konu bazlı analiz ürünün temel değerlerinden biridir. Ancak Edesis PDF'sinde konu bazlı sonuçlar bulunup bulunmadığı henüz doğrulanmamıştır. Bu nedenle konu analizi, PDF'de gerekli veriler mevcutsa MVP kapsamına alınabilir. Değilse ilk sürümde ders bazlı analiz sunulmalı; konu takibi, ek veri girişi veya ayrı bir soru/konu veri kaynağıyla genişletilmelidir.

---

# 3. Kullanıcılar ve Yetki Modeli

## 3.1 Birincil persona: Öğrenci

**Profil:** TYT ve AYT denemelerine düzenli giren, kendi gelişimini takip etmek isteyen üniversite adayı.

**Temel ihtiyaçlar:**
- Netlerin gelişimini görmek.
- Dersler arasındaki performans farklarını anlamak.
- Eksik konuları önceliklendirmek.
- Hedef bölümüne yaklaşma durumunu takip etmek.

**Kullanıcı hikâyeleri:**

- Bir öğrenci olarak, son altı denemede matematik netimin nasıl değiştiğini görmek istiyorum; böylece gelişimin düzenli olup olmadığını anlayabilirim.
- Bir öğrenci olarak, sık sık yanlış yaptığım konuları görmek istiyorum; böylece çalışma zamanımı daha verimli kullanabilirim.
- Bir öğrenci olarak, hedef sıralamamı kaydetmek istiyorum; böylece mevcut performansımı hedefimle karşılaştırabilirim.

## 3.2 İkincil persona: Aile üyesi / takip eden kullanıcı

**Profil:** Öğrencinin gelişimini takip eden, gerektiğinde çalışma planlamasına destek veren aile üyesi.

**Temel ihtiyaçlar:**
- Bütün sınav geçmişini tek ekranda görmek.
- Gelişim eğilimlerini takip etmek.
- Öğrencinin zorlandığı dersleri anlamak.
- Çalışma önerilerini öğrenciyle birlikte değerlendirmek.

**Kullanıcı hikâyeleri:**

- Bir aile üyesi olarak, son sınavın önceki sınavlara göre nasıl değiştiğini görmek istiyorum; böylece gelişimi somut verilerle değerlendirebilirim.
- Bir aile üyesi olarak, hedef sıralamaya ilişkin ilerlemeyi görmek istiyorum; böylece beklentilerimizi gerçekçi biçimde güncelleyebiliriz.
- Bir aile üyesi olarak, önceki PDF'leri tekrar aramadan sonuçlara ulaşmak istiyorum; böylece sınav geçmişini kolayca inceleyebilirim.

## 3.3 Erişim ve yetkilendirme

ASSUMED: İlk sürümde tek bir özel hesap kullanılacaktır. Öğrenci ve aile üyesi aynı hesapla giriş yapacaktır.

Bu yaklaşım başlangıç maliyetini ve uygulama karmaşıklığını azaltır. Ancak aynı hesabı kullanan kişiler arasında ayrı işlem geçmişi veya farklı yetkiler bulunmaz.

Güvenlik gereksinimleri:
- Korumalı sayfalara oturum doğrulaması olmadan erişilememelidir.
- Dosya indirme işlemleri de aynı erişim denetiminden geçmelidir.
- Hesap kurtarma ve oturum sonlandırma akışları bulunmalıdır.
- Gizli PDF bağlantıları herkese açık olmamalıdır.
- Gelecekte ayrı kullanıcı hesapları eklenebilmesi için veri modeli kullanıcı ve öğrenci profillerini birbirinden ayırmalıdır.

---

# 4. Ürün Deneyimi ve Ana Ekranlar

## 4.1 Ana dashboard

Ana ekran, kullanıcının uygulamayı açtığında sormak isteyeceği temel sorulara cevap vermelidir:

- Kaç deneme kaydedildi?
- Son denemede ne oldu?
- Netler genel olarak artıyor mu?
- Hangi derslerde gelişim var?
- Hangi dersler daha fazla çalışma gerektiriyor?
- Hedef sıralamaya ne kadar yakınım?

### Önerilen ekran düzeni

**Üst bölüm — KPI kartları**
- Toplam kayıtlı deneme sayısı.
- Son TYT neti.
- Son AYT neti.
- En yüksek TYT ve AYT netleri.
- Son sınavdan önceki karşılaştırılabilir sınava göre değişim.
- Hedef sıralama.

TYT ve AYT değerleri farklı sınav türlerini temsil ettiğinden tek bir ortak net gibi birleştirilmemelidir.

**Orta bölüm — Performans grafikleri**
- TYT toplam neti zaman grafiği.
- AYT toplam neti zaman grafiği.
- Seçilen derslerin net eğilimleri.
- Son N deneme veya seçilen tarih aralığı filtresi.

**Alt bölüm — Analiz ve eylemler**
- Son sınav özeti.
- Ders bazlı güçlü ve zayıf alanlar.
- Konu analizi mevcutsa öncelikli tekrar listesi.
- Son eklenen sınavlar.
- Yeni sonuç ekleme kısayolu.

### Dashboard davranışları

- Grafik noktalarına tıklanınca ilgili sınavın ayrıntıları açılmalıdır.
- Kullanıcı TYT ve AYT arasında filtreleme yapabilmelidir.
- Tarih aralığı değiştirildiğinde bütün ilişkili bileşenler aynı filtreye göre güncellenmelidir.
- Yeterli veri yoksa sistem sahte grafik göstermemeli; açıklayıcı bir boş durum ve yükleme çağrısı sunmalıdır.
- Değişim göstergeleri yalnızca karşılaştırılabilir sınavlar için hesaplanmalıdır.

## 4.2 Sınavlarım ekranı

Sınav geçmişi, tablo ve filtrelerden oluşmalıdır.

**Önerilen alanlar:**
- Sınav tarihi.
- Sınav adı.
- Sınav türü.
- Toplam net.
- Ders bazlı net özeti.
- Türkiye geneli sıralaması, mevcutsa.
- Veri kaynağı.
- Kayıt durumu.
- Detay bağlantısı.

**Filtreler:**
- TYT / AYT.
- Tarih aralığı.
- Deneme adı.
- Sıralama verisi bulunan sınavlar.
- Son yüklenenler.

Varsayılan sıralama en yeni sınavdan en eski sınava doğru olmalıdır.

## 4.3 Sınav ayrıntısı ekranı

Her sınavın kendine ait kalıcı bir ayrıntı sayfası olmalıdır.

Bölümler:
1. Sınav kimliği ve tarih.
2. Toplam doğru, yanlış, boş ve net değerleri.
3. Ders bazlı sonuçlar.
4. Varsa Türkiye geneli ve kurum sıralaması.
5. Varsa konu bazlı sonuçlar.
6. Önceki sınavla karşılaştırma.
7. Orijinal PDF dosyası.
8. Sonuçların içe aktarma ve düzeltme geçmişi.

PDF'de bulunmayan alanlar boş bırakılmalı veya "Bu PDF'de bulunmuyor" olarak işaretlenmelidir. Eksik veriler sıfır kabul edilmemelidir.

## 4.4 Ders analizi ekranı

Bu ekran dersleri kendi performans geçmişleri üzerinden incelemeyi sağlamalıdır.

Her ders için:
- Son net.
- En yüksek net.
- Seçilen dönemdeki ortalama net.
- Önceki denemeye göre değişim.
- Doğru, yanlış ve boş eğilimi.
- Konu verisi varsa konu bazlı başarı göstergeleri.

Bir dersteki net artışı, o dersin her konusunda başarı arttığı anlamına gelmez. Konu düzeyinde sonuç üretmek için doğrudan konu verisi veya yeterli soru etiketlemesi gerekir.

## 4.5 Hedefler ekranı

Kullanıcı aşağıdaki bilgileri tanımlayabilmelidir:
- Üniversite adı.
- Bölüm / program.
- Hedef sınav türü veya puan türü.
- Hedef sıralama.
- Hedef yılı.
- Hedefin oluşturulma tarihi.
- Hedefin aktif veya arşivlenmiş durumu.

Hedef kartı, mevcut performansın hedefle ilişkisini göstermelidir. Ancak deneme netinden üniversite yerleştirme sıralamasına doğrudan ve kesin dönüşüm yapılmamalıdır.

---

# 5. Ana Kullanıcı Akışları

## 5.1 İlk giriş ve kurulum

1. Kullanıcı özel giriş sayfasını açar.
2. Kimlik doğrulaması yapılır.
3. Öğrenci profili oluşturulur veya mevcut profil açılır.
4. TYT/AYT takip tercihi tanımlanır.
5. İsteğe bağlı hedef üniversite ve bölüm bilgileri girilir.
6. Kullanıcı PDF yüklemeye veya örnek arayüzü incelemeye yönlendirilir.

**Başarı kriteri:** Kullanıcı ilk sınavını sisteme aktarabilecek duruma gelir.

**Hata durumu:** Profil bilgisi tamamlanmamış olsa bile kullanıcı sınav ekleme işlevine ulaşabilmelidir. Hedef tanımlamak zorunlu olmamalıdır.

## 5.2 PDF yükleme ve veri çıkarma

1. Kullanıcı "Yeni Sınav Ekle" butonuna basar.
2. TYT veya AYT türünü seçer ya da sistem bunu PDF'den önerir.
3. PDF dosyasını seçer veya sürükleyip bırakır.
4. Dosya türü, boyutu ve içerik kontrolünden geçer.
5. PDF metni çıkarılır.
6. Sistem sınav adı, tarih, dersler, doğru, yanlış, boş, net ve sıralama gibi tanımlanabilen alanları belirler.
7. Sonuçlar doğrulama ekranında gösterilir.
8. Kullanıcı alanları düzenler.
9. Veri tutarlılığı kontrol edilir.
10. Kullanıcı kaydetmeyi onaylar.
11. Sınav kaydı, PDF referansı ve veri çıkarma sonucu kalıcı olarak saklanır.
12. Kullanıcı sınav ayrıntısı ekranına yönlendirilir.

**Temel kural:** Sistem, PDF'yi analiz etti diye sınavı otomatik olarak kesinleştirmemelidir. İlk sürümde kullanıcı onayı gereklidir.

## 5.3 Yeni sonuçları mevcut geçmişe ekleme

1. Kullanıcı yeni PDF'yi yükler.
2. Sistem sınavın tarihi, adı, türü ve varsa ayırt edici bilgilerini mevcut kayıtlarla karşılaştırır.
3. Muhtemel mükerrer kayıt varsa uyarı gösterir.
4. Kullanıcı yeni kayıt oluşturmayı, mevcut kaydı incelemeyi veya işlemi iptal etmeyi seçer.
5. Yeni sınav kaydedildiğinde ilgili grafikler ve özetler yeniden hesaplanır.

## 5.4 İki sınavı karşılaştırma

1. Kullanıcı sınav geçmişini açar.
2. İki sınav seçer.
3. Sistem yalnızca anlamlı biçimde karşılaştırılabilir alanları gösterir.
4. Toplam net, ders netleri ve varsa sıralama farkları sunulur.
5. Değişim hem sayısal hem görsel biçimde gösterilir.

Farklı sınav türleri veya farklı ders bileşimleri doğrudan karşılaştırılmamalıdır. Karşılaştırma uygun değilse sistem nedenini açıklamalıdır.

## 5.5 Konu eksiklerini belirleme

1. Sistem mevcut konu bazlı verileri inceler.
2. Verilerdeki eksik veya güvenilmez alanları belirler.
3. Yeterli veri bulunan konuları performans ölçütlerine göre sıralar.
4. Kullanıcıya öncelikli tekrar listesi sunulur.
5. Kullanıcı öneriyi inceler, tamamlandı olarak işaretler veya önceliği değiştirir.

Konu düzeyinde veri yoksa sistem ders netlerinden kesin konu teşhisi üretmemelidir. Kullanıcıya konu bazlı veri eklemesi gerektiği açıklanmalıdır.

---

# 6. PDF İçe Aktarma ve Veri Kalitesi

Bu alan ürünün en kritik teknik bileşenidir.

## 6.1 Edesis entegrasyonu yaklaşımı

ASSUMED: İlk sürümde Edesis'ten doğrudan API bağlantısı yapılmayacaktır. Kullanıcı, Edesis üzerinden indirdiği PDF dosyasını uygulamaya yükleyecektir.

Bu karar:
- Dış sistem erişim izinlerine bağımlılığı azaltır.
- Daha hızlı MVP geliştirilmesini sağlar.
- PDF'nin içerik biçimine odaklanmayı mümkün kılar.

Edesis'in doğrudan API, dışa aktarma veya otomatik senkronizasyon imkânları ayrıca doğrulanmalıdır. Web sitesinden otomatik veri çekme veya hesap bilgileriyle giriş yapma, resmi ve izinli bir yöntem doğrulanmadan kapsamda kabul edilmemelidir.

## 6.2 PDF ayrıştırma mimarisi

İşlem hattı:

PDF yükleme → dosya doğrulama → metin çıkarma → şablon tanıma → alan eşleştirme → tutarlılık kontrolü → kullanıcı doğrulaması → veri kaydı → analiz güncellemesi.

### Adım 1: Dosya doğrulama

- Dosyanın gerçekten PDF olması kontrol edilir.
- Boyut sınırı uygulanır.
- Bozuk veya şifreli dosyalar tespit edilir.
- Desteklenmeyen dosyalar için açık hata mesajı verilir.
- İçerik yalnızca dosya uzantısına güvenilerek kabul edilmez.

ASSUMED: İlk sürüm için 15 MB azami dosya boyutu başlangıç varsayımıdır. Gerçek Edesis PDF örneklerine göre ayarlanacaktır.

### Adım 2: Metin çıkarma

Metin tabanlı PDF için öncelikli yaklaşım, metni doğrudan PDF yapısından çıkarmaktır. OCR ilk tercih olmamalıdır.

PDF metni çıkarılamıyorsa:
- Kullanıcıya dosyanın okunamadığı bildirilir.
- Desteklenen bir dosya yüklemesi istenir.
- OCR özelliği gelecekteki geliştirme olarak değerlendirilebilir.

### Adım 3: Alan tanıma

Sistem aşağıdaki alanları tanımayı denemelidir:
- Sınav adı.
- Sınav tarihi.
- TYT / AYT türü.
- Öğrenci veya rapor kimliği mevcutsa ilgili tanımlayıcı.
- Ders adları.
- Doğru sayısı.
- Yanlış sayısı.
- Boş sayısı.
- Net.
- Türkiye geneli sıralaması.
- Kurum veya katılımcı sayısı, PDF'de varsa.
- Konu bazlı sonuçlar, PDF'de varsa.

Her alan için kaynak metin veya ayrıştırma konumu saklanması, gerektiğinde hatalı verinin denetlenmesine yardımcı olacaktır.

### Adım 4: Tutarlılık kontrolleri

- Doğru, yanlış ve boş sayıları negatif olmamalıdır.
- Ders toplamı biliniyorsa doğru + yanlış + boş toplamı soru sayısıyla tutarlı olmalıdır.
- Net formülü ilgili sınavın kuralıyla uyuşmalıdır.
- Tarih geçerli bir tarih olmalıdır.
- Sınav türü belirsizse kullanıcıdan seçim istenmelidir.
- Sıralama pozitif bir tam sayı olmalıdır.
- PDF'de olmayan değerler otomatik olarak uydurulmamalıdır.

ASSUMED: Yaygın net hesabı olan doğru − yanlış/4 başlangıçta desteklenecektir. Ancak hesaplama, Edesis raporunun ve ilgili sınav türünün kurallarıyla doğrulanmadan evrensel kural olarak uygulanmamalıdır. PDF'deki net değeri varsa kaynak değeri de saklanmalı ve tutarsızlık halinde kullanıcıya gösterilmelidir.

### Adım 5: Kullanıcı doğrulaması

Doğrulama ekranında:
- Çıkarılan değerler düzenlenebilir olmalıdır.
- Belirsiz alanlar görsel olarak işaretlenmelidir.
- PDF'deki değer ile sistemin çıkardığı değer karşılaştırılabilmelidir.
- Kaydetmeden önce bir özet gösterilmelidir.
- Kullanıcı yükleme işlemini iptal edebilmelidir.

### Adım 6: Veri çıkarma güveni

İlk sürümde her alan için teknik bir güven puanı tutulabilir. Bu puan, ayrıştırıcının alanı ne kadar açık biçimde eşleştirdiğini belirtir; gerçek doğruluk olasılığı olarak yorumlanmamalıdır.

Düşük güvenli alanlar manuel doğrulama gerektirmelidir.

---

# 7. Veri Modeli

İlk sürüm ilişkisel veri modeli üzerine kurulmalıdır.

## 7.1 User

| Alan | Açıklama |
|---|---|
| id | Kullanıcı kimliği |
| email | Giriş için e-posta |
| password_hash / auth_provider_id | Kimlik doğrulama referansı |
| created_at | Oluşturulma zamanı |
| updated_at | Son güncelleme |

Parolalar düz metin olarak saklanmamalıdır. Yönetilen kimlik doğrulama sağlayıcısı tercih edilirse parola saklama sorumluluğu sağlayıcıya bırakılabilir.

## 7.2 StudentProfile

| Alan | Açıklama |
|---|---|
| id | Öğrenci profili kimliği |
| owner_user_id | Profili yöneten hesap |
| display_name | Görünen ad |
| exam_year | Hedef sınav yılı |
| created_at | Oluşturulma zamanı |

ASSUMED: İlk sürümde bir hesap altında tek öğrenci profili bulunacaktır. Veri modelinde bu sınırlama gereksiz yere katılaştırılmamalıdır.

## 7.3 Exam

| Alan | Açıklama |
|---|---|
| id | Sınav kaydı kimliği |
| student_profile_id | Öğrenci profili |
| exam_type | TYT veya AYT |
| exam_name | Deneme adı |
| exam_date | Sınav tarihi |
| total_net | Toplam net |
| correct_count | Toplam doğru, mevcutsa |
| incorrect_count | Toplam yanlış, mevcutsa |
| blank_count | Toplam boş, mevcutsa |
| national_rank | Türkiye geneli sıralaması, mevcutsa |
| participant_count | Katılımcı sayısı, mevcutsa |
| source_provider | Edesis |
| import_status | Taslak, doğrulandı, hata |
| created_at | Kayıt zamanı |
| updated_at | Güncelleme zamanı |

Eksik veriler için null kullanılmalı, sıfırla temsil edilmemelidir.

## 7.4 ExamSubjectResult

| Alan | Açıklama |
|---|---|
| id | Ders sonucu kimliği |
| exam_id | İlişkili sınav |
| subject_code | Standart ders kodu |
| source_subject_name | PDF'deki özgün ders adı |
| correct_count | Doğru sayısı |
| incorrect_count | Yanlış sayısı |
| blank_count | Boş sayısı |
| net | Ders neti |

Standart ders kodu, farklı PDF'lerde aynı dersin farklı yazımlarla geçmesi halinde analizlerin tutarlı kalmasını sağlar.

## 7.5 ExamTopicResult

| Alan | Açıklama |
|---|---|
| id | Konu sonucu kimliği |
| exam_id | İlişkili sınav |
| subject_code | Ders kodu |
| topic_id | Standart konu kimliği |
| correct_count | Doğru sayısı |
| incorrect_count | Yanlış sayısı |
| blank_count | Boş sayısı |
| source_label | PDF'deki özgün konu etiketi |

Bu tablo yalnızca konu verisi gerçekten mevcut olduğunda doldurulmalıdır.

## 7.6 UploadedDocument

| Alan | Açıklama |
|---|---|
| id | Dosya kimliği |
| owner_user_id | Dosyanın sahibi |
| exam_id | İlişkili sınav, işlem tamamlanınca |
| storage_key | Özel depolama anahtarı |
| original_filename | Orijinal dosya adı |
| file_size | Dosya boyutu |
| checksum | Mükerrer dosya tespiti için özet |
| processing_status | Yükleme ve ayrıştırma durumu |
| uploaded_at | Yüklenme zamanı |

PDF dosyası herkese açık depolama alanında tutulmamalıdır.

## 7.7 ImportJob

| Alan | Açıklama |
|---|---|
| id | İçe aktarma işi |
| document_id | PDF kimliği |
| parser_version | Kullanılan ayrıştırıcı sürümü |
| status | Kuyrukta, işleniyor, tamamlandı, hata |
| extracted_data | Ara sonuçlar |
| validation_errors | Tutarlılık hataları |
| created_at | İş oluşturma zamanı |
| completed_at | Tamamlanma zamanı |

Ara sonuçlar gerektiğinde denetlenebilir olmalı; ancak hassas veriler gereksiz yere veya sınırsız süreyle tutulmamalıdır.

## 7.8 TargetGoal

| Alan | Açıklama |
|---|---|
| id | Hedef kimliği |
| student_profile_id | Öğrenci profili |
| university_name | Üniversite |
| program_name | Bölüm |
| target_rank | Hedef sıralama |
| score_type | İlgili puan türü |
| exam_year | Hedef yılı |
| is_active | Aktif hedef durumu |
| created_at | Oluşturulma zamanı |

## 7.9 StudyRecommendation

| Alan | Açıklama |
|---|---|
| id | Öneri kimliği |
| student_profile_id | Öğrenci profili |
| subject_code | İlgili ders |
| topic_id | İlgili konu, varsa |
| recommendation_type | Tekrar, pratik, analiz |
| reason | Önerinin gerekçesi |
| priority | Öncelik seviyesi |
| status | Bekliyor, tamamlandı, ertelendi |
| created_at | Oluşturulma zamanı |

## 7.10 Veri ilişkileri

```text
User
 └── StudentProfile
      ├── Exam
      │    ├── ExamSubjectResult
      │    ├── ExamTopicResult
      │    └── UploadedDocument
      │          └── ImportJob
      ├── TargetGoal
      └── StudyRecommendation
```

Bu yapı, yeni sınav kayıtları eklendikçe geçmişi korur ve raporları standart biçimde üretir.

---

# 8. Analitik ve Hesaplama Kuralları

## 8.1 Net hesaplama

- Kaynak PDF'de net varsa kaynak değeri saklanmalıdır.
- Net yeniden hesaplanıyorsa kullanılan formül ve formül sürümü tanımlı olmalıdır.
- Kaynak net ile hesaplanan net arasında fark varsa kullanıcı uyarılmalıdır.
- Fark otomatik olarak kaynak verinin üzerine yazılmamalıdır.

## 8.2 Performans eğilimleri

Dashboard aşağıdaki metrikleri sunmalıdır:
- Son sınav neti.
- En yüksek net.
- Son N sınavın ortalama neti.
- Önceki karşılaştırılabilir sınava göre fark.
- Ders bazında gelişim.
- Seçilen tarih aralığındaki eğilim.

En yüksek net ile tipik performans birbirinden ayrılmalıdır. Tek bir rekor sınav, öğrencinin sürekli bu seviyede performans gösterdiğini kanıtlamaz.

## 8.3 Sıralama analizi

Türkiye geneli sıralaması yalnızca raporda mevcut olduğunda kaydedilmelidir.

- Daha küçük sıralama numarası genellikle daha iyi bir sıralamayı ifade eder.
- Sıralama değişimi hesaplanırken katılımcı sayısı ve sınav kapsamı dikkate alınmalıdır.
- Farklı katılımcı gruplarındaki sıralamalar bire bir karşılaştırılabilir kabul edilmemelidir.
- Hedef sıralama ile mevcut deneme sıralaması arasındaki fark açıklayıcı biçimde sunulmalıdır.

## 8.4 Hedef takibi

Hedef kartında:
- Hedef bölüm.
- Hedef sıralama.
- Son mevcut sıralama, varsa.
- Hedefe sayısal mesafe.
- Son dönemdeki gelişim eğilimi.
- Verinin hangi tarihe ait olduğu.

Gösterilmelidir.

Mevcut deneme sıralaması yoksa hedefe kalan mesafe hesaplanmamalıdır. Üniversite yerleştirme sonucu, deneme netlerinden kesin biçimde çıkarılmamalıdır.

## 8.5 Konu önceliklendirme

Konu verisi mevcutsa öneriler şu sinyalleri kullanabilir:
- Yanlış oranı.
- Boş oranı.
- Tekrarlayan başarısızlık.
- Yakın tarihli sınavlardaki performans.
- Önceki çalışmadan sonra gözlenen değişim.

Öneri mantığı başlangıçta açıklanabilir kurallara dayanmalıdır. Örneğin aynı konuda birden fazla denemede düşük doğruluk görülmesi, tekrar önerisini tetikleyebilir.

Konu verisi yoksa yalnızca ders bazlı göstergelerden konu teşhisi üretilmemelidir.

---

# 9. Teknik Mimari

## 9.1 Önerilen mimari

MVP için modüler, yönetilebilir bir web uygulaması tercih edilmelidir. İlk aşamada mikroservis mimarisi gerekli değildir.

```text
Web Tarayıcısı
      |
      v
Web Arayüzü
      |
      v
Kimlik Doğrulama + API
      |
      +----------------------+
      |                      |
      v                      v
İlişkisel Veritabanı     Özel Dosya Depolama
      |                      |
      |                      v
      |                 PDF İşleme
      |                      |
      +<---------------------+
      |
      v
Analitik ve Raporlama
      |
      v
Dashboard
```

## 9.2 Teknoloji önerisi

ASSUMED: Başlangıç için aşağıdaki teknoloji grubu uygun bir seçenektir; ekip yetkinliği ve barındırma tercihine göre değiştirilebilir.

- **Frontend:** React ve TypeScript tabanlı bir web arayüzü.
- **UI:** Erişilebilir, tutarlı bileşen sistemi ve grafik kütüphanesi.
- **Backend:** TypeScript tabanlı API veya yönetilen backend hizmeti.
- **Veritabanı:** PostgreSQL.
- **Kimlik doğrulama:** Yönetilen kimlik doğrulama veya güvenli sunucu tarafı oturum sistemi.
- **Dosya depolama:** Özel erişimli nesne depolama.
- **PDF ayrıştırma:** Metin tabanlı PDF için sunucu tarafında PDF metin çıkarma kütüphanesi.
- **Barındırma:** HTTPS, güvenli ortam değişkenleri ve otomatik dağıtım destekleyen bir platform.
- **Hata izleme:** Kişisel veri içermeyen uygulama logları ve hata izleme.

Bu bileşenlerin tamamı tek bir dağıtım sürecinde yönetilebilir.

## 9.3 API taslağı

Önerilen API uçları:

```http
POST   /api/imports
GET    /api/imports/{importId}
POST   /api/imports/{importId}/confirm

GET    /api/exams
POST   /api/exams
GET    /api/exams/{examId}
PATCH  /api/exams/{examId}
DELETE /api/exams/{examId}

GET    /api/exams/{examId}/subjects
GET    /api/analytics/overview
GET    /api/analytics/trends
GET    /api/analytics/subjects

GET    /api/goals
POST   /api/goals
PATCH  /api/goals/{goalId}
DELETE /api/goals/{goalId}

GET    /api/recommendations
PATCH  /api/recommendations/{recommendationId}
```

### İçe aktarma yanıtı örneği

```json
{
  "importId": "imp_example",
  "status": "awaiting_confirmation",
  "exam": {
    "examType": "TYT",
    "examName": "Örnek Deneme",
    "examDate": "2026-10-10",
    "totalNet": 72.5
  },
  "warnings": [
    "National rank was not detected"
  ]
}
```

Bu örnek yalnızca API sözleşmesini açıklamak içindir; gerçek Edesis verisi değildir.

## 9.4 İşlem güvenilirliği

- İçe aktarma işlemleri durum bilgisiyle izlenmelidir.
- Büyük dosya işleme işlemleri gerektiğinde arka plan işine dönüştürülmelidir.
- Tekrar gönderilen istekler mükerrer kayıt oluşturmamalıdır.
- Bir sınavın kaydedilmesi ve ders sonuçlarının eklenmesi tutarlı bir işlem kapsamında yapılmalıdır.
- Ayrıştırma başarısızlığı, kısmi verinin doğrulanmış sınav olarak kaydedilmesine yol açmamalıdır.
- Grafik verileri gerektiğinde veritabanından yeniden hesaplanabilmelidir.

---

# 10. Güvenlik, Gizlilik ve Veri Yönetimi

Uygulama özel sınav sonuçları ve kişisel eğitim verileri sakladığından güvenlik tasarımın temel gereksinimidir.

## 10.1 Erişim kontrolü

- Bütün özel API uçları kimlik doğrulaması gerektirmelidir.
- Her veri sorgusu kullanıcının yetkili olduğu öğrenci profiliyle sınırlandırılmalıdır.
- Bir sınavın kimliğini bilmek, o sınava erişmek için yeterli olmamalıdır.
- Dosya bağlantıları kısa ömürlü imzalı URL veya yetkilendirilmiş indirme uçları üzerinden verilmelidir.
- Oturum sonlandırıldığında korumalı kaynaklara erişim engellenmelidir.

## 10.2 Dosya güvenliği

- PDF dosyaları özel depolamada tutulmalıdır.
- Dosya adı güvenli biçimde normalize edilmelidir.
- Dosya türü ve içerik doğrulaması yapılmalıdır.
- İşleme servisleri en az yetki ilkesiyle çalışmalıdır.
- PDF içeriğinden gelen metin güvenilmeyen girdi olarak ele alınmalıdır.
- Dosyalar dış bağlantı veya gömülü içerik nedeniyle otomatik olarak çalıştırılmamalıdır.

## 10.3 Veri saklama ve silme

Kullanıcı:
- Bir sınav kaydını silebilmelidir.
- İlişkili PDF'nin saklanıp saklanmayacağını yönetebilmelidir.
- Hesabını ve ilişkili verilerini silmek için bir süreç başlatabilmelidir.
- Veri dışa aktarma talebinde bulunabilmelidir.

Silme işleminin sınav kayıtları, PDF dosyaları, ara ayrıştırma sonuçları ve yedekler üzerindeki etkisi dokümante edilmelidir.

## 10.4 Gizlilik

- Kullanıcı verileri başka kullanıcılara açık olmamalıdır.
- PDF içeriği gereksiz üçüncü taraf servislerine gönderilmemelidir.
- Hata kayıtlarında PDF metni, parola veya gereksiz kişisel bilgi tutulmamalıdır.
- Analitik sistemler için mümkün olduğunca anonim veya toplulaştırılmış veriler kullanılmalıdır.
- Kullanıcıya veri işleme ve saklama yaklaşımı açıkça bildirilmelidir.

Türkiye'deki kişisel veri işleme yükümlülükleri ve uygulanabilir KVKK gereksinimleri, uygulamanın gerçek veri akışı ve barındırma düzeni üzerinden ayrıca değerlendirilmelidir.

---

# 11. Hata Durumları ve Kenar Senaryolar

## 11.1 PDF hataları

**Bozuk PDF**
- Dosya işlenemez.
- Kullanıcıya yeniden yükleme önerilir.
- Hatalı bir sınav kaydı oluşturulmaz.

**Metin çıkarılamıyor**
- Dosyanın taranmış veya desteklenmeyen biçimde olabileceği açıklanır.
- Kullanıcıya alternatif dosya yüklemesi sunulur.

**Beklenmeyen Edesis formatı**
- Bilinmeyen alanlar yok sayılarak sessizce kayıt yapılmaz.
- Ayrıştırma uyarısı gösterilir.
- Kullanıcı alanları manuel girebilir.

**Yanlış sınav türü**
- TYT/AYT tahmini kullanıcı tarafından değiştirilebilir.
- Tür değişince ders ve alan doğrulamaları tekrar çalıştırılır.

## 11.2 Veri tutarsızlıkları

**Net uyuşmazlığı**
- Kaynak net ve hesaplanan net gösterilir.
- Farkın nedeni kullanıcıya açıklanır.
- Otomatik üzerine yazma yapılmaz.

**Eksik sıralama**
- Sıralama boş bırakılır.
- Grafik ve hedef analizinde mevcut olmayan veri kullanılmaz.

**Mükerrer sınav**
- Tarih, tür, ad ve dosya özeti karşılaştırılır.
- Muhtemel tekrar için kullanıcıdan onay istenir.

**Yanlış tarih**
- PDF'deki tarih kullanıcıya gösterilir.
- Tarih düzeltilebilir olmalıdır.

**Sınav sonuçlarının düzeltilmesi**
- Değiştirilen değerler ilişkili analizleri güncellemelidir.
- Kayıt güncellemesi başarısız olursa eski geçerli veri korunmalıdır.

## 11.3 Analiz kenar durumları

**Tek sınav bulunması:** Eğilim grafiği yerine tek veri noktası ve açıklama gösterilir.

**Farklı sınav kapsamları:** Doğrudan karşılaştırma engellenir veya karşılaştırmanın sınırlılıkları açıklanır.

**Ders adı değişikliği:** Özgün PDF etiketi korunur; standart ders eşlemesi yönetilir.

**Konu verisi bulunmaması:** Konu önerileri üretilmez; kullanıcıya ders bazlı analizin mevcut olduğu bildirilir.

**Hedefin değiştirilmesi:** Geçmiş sınav kayıtları değişmez; hedef kartı yeni hedefe göre güncellenir.

**Veritabanı veya ağ hatası:** Kullanıcıya işlemin başarısız olduğu açıkça bildirilir; kaydedilmiş gibi davranılmaz.

---

# 12. UX, Erişilebilirlik ve Görsel Dil

## 12.1 Tasarım yaklaşımı

Ürün profesyonel bir analiz paneli görünümüne sahip olmalıdır:
- Açık arka plan.
- Sade, yüksek kontrastlı kartlar.
- Net ve okunaklı tipografi.
- Az ama tutarlı renk kullanımı.
- Net eğilimleri gösteren çizgi grafikler.
- Dersleri karşılaştıran çubuk grafikler.
- Anlaşılır filtreler.
- Mobil ekranda sadeleştirilmiş kart düzeni.

Renk tek başına anlam taşımamalıdır. Artış, düşüş, uyarı ve eksik veri metin veya simgeyle de ifade edilmelidir.

## 12.2 Erişilebilirlik

- Klavye ile gezinme.
- Form alanları için açık etiketler.
- Grafikler için metinsel özet veya erişilebilir tablo.
- Yeterli renk kontrastı.
- Hatalarda alan bazlı açıklamalar.
- Yükleme durumlarının ekran okuyuculara bildirimi.
- Mobil ekranlarda taşmayan tablo ve grafikler.

## 12.3 Boş durumlar

İlk kullanımda boş dashboard yerine açıklayıcı bir başlangıç ekranı gösterilmelidir.

Örnek:

"Henüz sınav kaydetmedin. İlk Edesis PDF'ni yükleyerek performans geçmişini oluşturmaya başlayabilirsin."

Konu verisi yoksa:

"Bu sınav raporunda konu bazlı sonuç bulunamadı. Şimdilik ders performansını takip edebilir, konu analizi için ek veri girebilirsin."

---

# 13. Başarı Metrikleri ve Ölçüm Planı

Aşağıdaki değerler doğrulanmış sonuçlar değil, MVP için başlangıç hedefleridir.

## 13.1 Ürün metrikleri

| Metrik | İlk hedef |
|---|---|
| İlk sınavı başarıyla kaydetme oranı | En az %90 |
| PDF içe aktarma ve doğrulama tamamlama oranı | En az %90 |
| Temel alanlarda manuel düzeltme gerektirmeyen kayıt oranı | En az %85 |
| Başarılı PDF işleme oranı | Desteklenen PDF'lerde en az %95 |
| Dashboard açılış süresi | Tipik kullanımda 2 saniyenin altında |
| Veri kaybı nedeniyle başarısız kayıt | 0 tolerans |
| Kritik erişim kontrolü ihlali | 0 tolerans |

PDF işleme hedefleri, gerçek Edesis örneklerinden oluşan test kümesiyle ölçülmelidir. Desteklenmeyen dosyalar başarı oranı hesabında ayrı raporlanmalıdır.

## 13.2 Kullanıcı değeri metrikleri

- Yeni sınav eklemek için gereken ortalama süre.
- Kullanıcının kayıtlı sınavları karşılaştırma sıklığı.
- Ders analizi ekranının kullanım sıklığı.
- Konu önerilerinin incelenme ve tamamlanma oranı.
- Hatalı veri düzeltme oranı.
- Kullanıcı geri bildirim puanı.

Tek bir öğrencinin performansından istatistiksel olarak genellenebilir ürün başarısı çıkarılmamalıdır. Başlangıçta nitel geri bildirim ve görev tamamlama ölçümleri daha anlamlıdır.

## 13.3 Olay izleme planı

Önerilen olaylar:
- `login_succeeded`
- `exam_pdf_uploaded`
- `exam_pdf_parse_succeeded`
- `exam_pdf_parse_failed`
- `exam_import_confirmed`
- `exam_import_corrected`
- `exam_viewed`
- `exam_comparison_created`
- `analytics_dashboard_viewed`
- `goal_created`
- `recommendation_viewed`
- `recommendation_completed`

Olay kayıtlarında PDF'nin gerçek metni, kimlik bilgileri veya gereksiz kişisel veri tutulmamalıdır.

---

# 14. Test Stratejisi ve Kabul Kriterleri

## 14.1 PDF test kümesi

Geliştirme öncesinde gerçek Edesis raporlarından, izinli biçimde elde edilmiş temsilî bir test kümesi oluşturulmalıdır.

Test kümesi şu varyasyonları kapsamalıdır:
- TYT ve AYT.
- Farklı deneme adları.
- Farklı tarihler.
- Sıralama içeren ve içermeyen raporlar.
- Eksik veya ek alanlı raporlar.
- Farklı sayfa sayıları.
- Bozuk PDF ve boş dosya örnekleri.

Gerçek sınav sonuçları testlerde kullanılacaksa bunların gizliliği korunmalı ve erişim sınırlandırılmalıdır.

## 14.2 Fonksiyonel kabul kriterleri

**PDF yükleme**
- Geçerli PDF yüklenebilmelidir.
- Geçersiz dosyalar açıklayıcı hatayla reddedilmelidir.
- Aynı dosya tekrar yüklendiğinde mükerrer kayıt uyarısı verilmelidir.

**Veri çıkarma**
- Desteklenen alanlar test PDF'leriyle karşılaştırılmalıdır.
- Doğru, yanlış, boş ve net değerleri kaynak raporla doğrulanmalıdır.
- Belirsiz alanlar kullanıcıya gösterilmelidir.
- Kullanıcı verileri kaydetmeden düzeltebilmelidir.

**Dashboard**
- Kaydedilen sınavlar grafiklerde doğru görünmelidir.
- Sınav silme veya düzenleme sonrası analizler tutarlı kalmalıdır.
- Veri bulunmayan alanlar sıfır olarak gösterilmemelidir.

**Hedefler**
- Kullanıcı hedef oluşturabilmeli, düzenleyebilmeli ve arşivleyebilmelidir.
- Hedef değişimi geçmiş sınav kayıtlarını bozmamalıdır.

**Güvenlik**
- Oturumsuz kullanıcılar özel verilere erişememelidir.
- Yetkisiz dosya indirme denemeleri reddedilmelidir.
- API üzerinden doğrudan erişim kontrolleri doğrulanmalıdır.

## 14.3 Regresyon testleri

PDF ayrıştırıcısı güncellendiğinde daha önce desteklenen raporlar tekrar test edilmelidir. Bir PDF formatındaki iyileştirme başka bir formatta alan eşleştirmesini bozmamalıdır.

---

# 15. Geliştirme Yol Haritası

Tahminler, küçük bir ekip veya deneyimli bir tam kapsamlı geliştirici tarafından yürütülen MVP için başlangıç tahminidir; Edesis PDF'si incelenmeden kesin teslim tarihi verilmemelidir.

## Aşama 1 — Kaynak doğrulama ve keşif

**Tahmini süre:** 2–4 iş günü

- Edesis PDF örneklerini inceleme.
- Veri alanlarını ve farklı rapor biçimlerini belirleme.
- Net hesaplama ve sıralama kurallarını doğrulama.
- Ana ekranların taslağını oluşturma.
- Veri modeli ve içe aktarma sözleşmesini netleştirme.

**Çıkış kriteri:** Desteklenecek PDF biçimi ve alan eşleme kuralları yazılı hale getirilmiş olmalıdır.

## Aşama 2 — Uygulama temeli

**Tahmini süre:** 3–5 iş günü

- Proje iskeleti.
- Kimlik doğrulama.
- Veritabanı şeması.
- Özel dosya depolama.
- Temel gezinme ve responsive tasarım.
- İlk dağıtım ortamı.

**Çıkış kriteri:** Kullanıcı güvenli biçimde giriş yapabilmeli ve uygulama özel ortamda çalışmalıdır.

## Aşama 3 — PDF içe aktarma

**Tahmini süre:** 4–7 iş günü

- PDF yükleme.
- Metin çıkarma.
- Alan eşleme.
- Tutarlılık kontrolü.
- Düzeltme ve onay ekranı.
- Hata yönetimi.
- Mükerrer kayıt kontrolü.

**Çıkış kriteri:** Test kümesindeki desteklenen PDF'ler doğru alanlarla içe aktarılabilmelidir.

## Aşama 4 — Dashboard ve analiz

**Tahmini süre:** 4–6 iş günü

- Sınav geçmişi.
- Sınav ayrıntısı.
- Ders bazlı grafikler.
- TYT/AYT filtreleri.
- Sınav karşılaştırması.
- Hedef üniversite ve sıralama ekranı.

**Çıkış kriteri:** Kaydedilen sınavlar görsel ve sayısal olarak tutarlı biçimde karşılaştırılabilmelidir.

## Aşama 5 — Kalite, güvenlik ve beta

**Tahmini süre:** 3–5 iş günü

- Uçtan uca testler.
- Yetki kontrolleri.
- Hata durumları.
- Mobil tarayıcı testi.
- PDF regresyon testleri.
- Yedekleme ve geri yükleme denemesi.
- İlk kullanıcı geri bildirimi.

**Toplam başlangıç tahmini:** Yaklaşık 3–5 hafta. Bu tahmin kapsamın sabit kalmasına ve teknik engellerin sınırlı olmasına bağlıdır.

---

# 16. Temel Riskler ve Kararlar

## Risk 1: PDF formatı beklenenden daha karmaşık olabilir

**Etkisi:** Alan çıkarma doğruluğu düşebilir ve manuel düzeltme ihtiyacı artabilir.

**Azaltma:** Kodlamaya başlamadan önce gerçek PDF örneklerini analiz etmek ve sabit test kümesi oluşturmak.

## Risk 2: Konu verisi raporda bulunmayabilir

**Etkisi:** Konu eksikleri otomatik olarak belirlenemeyebilir.

**Azaltma:** Ders bazlı analizle başlamak; konu verisi için manuel giriş veya ek veri kaynağı seçeneğini tasarlamak.

## Risk 3: Deneme sıralaması hedef yerleştirme sıralamasıyla aynı olmayabilir

**Etkisi:** Kullanıcı hedefe yakınlığı olduğundan iyi veya kötü yorumlayabilir.

**Azaltma:** Deneme sıralamasını ve hedef sıralamasını ayrı alanlarda tutmak; tahmini kesin sonuç gibi sunmamak.

## Risk 4: Tek hesap güvenlik ve kullanım kolaylığı arasında ödünleşim yaratabilir

**Etkisi:** İki kişi aynı hesabı kullandığında ayrı kullanıcı geçmişi ve ayrı yetki kontrolü sağlanamaz.

**Azaltma:** MVP'de tek hesapla başlamak, ancak kullanıcı ve öğrenci profilini veri modelinde ayırmak.

## Risk 5: Yanlış eşleştirme analitik sonuçları bozabilir

**Etkisi:** Bir dersin farklı adlarla kaydedilmesi veya yanlış sınav tarihinin kullanılması grafiklerde hatalı eğilim oluşturabilir.

**Azaltma:** Standart ders kodları, düzenleme geçmişi, kullanıcı onayı ve veri tutarlılık kontrolleri.

---

# 17. MVP Dışı Bırakılan Özellikler

İlk sürümün zamanında ve güvenilir biçimde tamamlanması için aşağıdakiler kapsam dışında tutulmalıdır:

- Edesis hesabına doğrudan giriş ve otomatik senkronizasyon.
- Birden fazla öğrenciyi yöneten genel bir eğitim platformu.
- Öğretmen, sınıf ve kurum yönetimi.
- Gelişmiş yapay zekâ tabanlı kişisel koç.
- Soru kitapçığındaki bütün soruları otomatik tanıma.
- Her yanlışın nedenini otomatik açıklama.
- Kesin üniversite yerleştirme tahmini.
- Sosyal paylaşım ve herkese açık sıralama tabloları.
- Ücretlendirme ve abonelik sistemi.
- Yerel mobil uygulama.

Bu kararlar, ürünün ana vaadi olan doğru sonuç kaydı ve güvenilir performans takibine odaklanmasını sağlar.

---

# 18. MVP Tamamlanma Tanımı

MVP aşağıdaki koşulların tümü karşılandığında kullanıma hazır kabul edilir:

1. Kullanıcı özel web uygulamasına güvenli biçimde giriş yapabilir.
2. Edesis'ten alınan desteklenen bir PDF'yi yükleyebilir.
3. Sistem PDF'den tanıyabildiği sınav alanlarını çıkarabilir.
4. Kullanıcı çıkarılan alanları kontrol edip düzeltebilir.
5. Doğrulanan sınav kalıcı olarak kaydedilir.
6. TYT ve AYT kayıtları birbirinden ayrılır.
7. Ders sonuçları standart veri modeliyle tutulur.
8. Sınav geçmişi tarih sıralı gösterilir.
9. Dashboard netlerin gelişimini ve ders bazlı performansı doğru biçimde gösterir.
10. Kullanıcı hedef üniversite, bölüm ve sıralama belirleyebilir.
11. PDF dosyaları yalnızca yetkili kullanıcı tarafından görüntülenebilir.
12. Hatalı, eksik ve mükerrer kayıt senaryoları yönetilir.
13. Veri değişikliği sonrasında grafikler ve analizler tutarlı kalır.
14. Yedekleme, geri yükleme ve veri silme süreçleri belgelenir.

---

# 19. Geliştirme Öncesi Açık Kararlar

Aşağıdaki noktalar doğrulanmadan uygulamanın tüm gereksinimleri kesinleşmiş sayılmamalıdır.

- **PDF şablonu:** Edesis'in gerçek rapor formatı, başlıkları ve alanları.
- **Konu verisi:** Edesis raporunda ders bazlı ve konu bazlı sonuçların bulunup bulunmadığı.
- **Net kuralı:** PDF'de hesaplanan netlerin hangi kurallara dayandığı.
- **Sıralama kapsamı:** Türkiye geneli sıralaması ve katılımcı sayısının raporda bulunup bulunmadığı.
- **Hedef yılı:** Takip edilecek sınav dönemi.
- **Veri saklama politikası:** PDF ve ara ayrıştırma sonuçlarının ne kadar süre saklanacağı.
- **Tek hesap erişimi:** Her iki kullanıcının aynı hesabı paylaşmasının kabul edilebilirliği.
- **Dağıtım bütçesi:** Barındırma, dosya depolama, alan adı ve olası üçüncü taraf servis maliyetleri.

## Son ürün yönü

Sınav Takip'in ayırt edici değeri, PDF'leri arşivlemekten çok **her yeni denemeyi anlamlı bir performans geçmişine dönüştürmesidir**.

Bu nedenle geliştirme sırası kesin olmalıdır:

1. PDF'den doğru veri çıkarma.
2. Kullanıcı doğrulaması ve güvenilir kayıt.
3. Sınav geçmişi ve performans dashboard'u.
4. Hedef sıralama takibi.
5. Verinin izin verdiği ölçüde konu analizi.
6. Çalışma önerileri ve kişiselleştirme.

Bu sıralama, görsel açıdan güçlü ancak verisi güvenilir olmayan bir uygulama yerine, başlangıçta sade fakat gerçek kullanımda değer üreten bir ürün ortaya çıkarır.