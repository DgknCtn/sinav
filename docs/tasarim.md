# Tasarım yönü (v2)

_Durum: **A — Optik form seçildi (30.11.2026).** Maketler: Sınav Takip tasarım yönleri canvas'ı (üç telefon ekranı, demo veriyle)._

## Kime, ne için?

- **Öğrenci (17–18 yaş):** Kendi gidişatını görmek ve neye çalışacağını bilmek istiyor. Deneme, optik form, kurşun kalem, defter ve fosforlu kalem onun gündelik dünyası.
- **Anne ve baba:** Teknik değiller, telefondan giriyorlar. İlk bakışta "iyi mi gidiyor?" sorusunun cevabını görmek, gerekirse raporu indirmek istiyorlar.
- **Tek iş:** Telefonda, tek elle, 10 saniyede "durum nasıl?" sorusunu cevaplamak.

Bugünkü indigo ve shadcn kart düzeni bu konuya özgü değil; "her uygulama" gibi görünüyor. Üç yön de görsel dilini öğrencinin kendi dünyasından alıyor.

## Ortak bilgi mimarisi (üç yönde de aynı)

- **Alt menü:** Özet · Sınavlar · **Ekle** (ortada) · Plan · Daha fazla. Konular, Dersler ve Hedefler, "Daha fazla" altında tek bir **Analiz** ekranında, sekmelerle birleşiyor.
- **Özet ilk ekranı (aile görünümü), yukarıdan aşağıya:**
  1. YKS geri sayımı
  2. Gidişat: yükseliyor, sabit ya da düşüyor
  3. TYT ve AYT son deneme kartları: net, öncekine göre ▲/▼, sıralama değişimi
  4. "Net"in tek cümlelik açıklaması
  5. Tek cümlelik içgörü
  6. Hedefe uzaklık ve bu haftanın planı
  7. "Veli raporunu indir"
- Sayfa başlığı ve açıklama tekrarları kalkıyor; çift "Ekle" butonu teke iniyor.

## A — Optik form (önerilen)

Bir YKS öğrencisinin en çok tanıdığı nesneden yola çıkıyor: optik cevap kâğıdı.

| Rol | Renk |
|---|---|
| Kâğıt (zemin) | `#FBFBF9` |
| Grafit (metin, dolu kutucuk) | `#23252B` |
| Optik pembesi (form baskısı: çizgiler, kutular) | `#D9436A` / koyu `#B8325A` |
| Doğru yeşili (artış) | `#12805C` |
| Kurşun gri (ikincil metin) | `#6B6F78` |

- **Yazı:** Atkinson Hyperlegible Next (okunurluk için tasarlanmış; aileler için de rahat). Rakamlar Atkinson Hyperlegible Mono ile optik formun numara kutularında. Bu ailenin sıfırı çizgilidir (0 ile O karışmasın diye); Google Fonts sürümünde düz sıfır seçeneği olmadığından bilinçli olarak korunuyor.
- **İmza öğesi:** Net, formdaki numara kutuları gibi tek tek kutulara yazılıyor (`7 9 , 2 5`). Gidişat, son 5 denemeyi temsil eden 5 cevap yuvarlağıyla gösteriliyor: dolu yuvarlak, o denemenin bir öncekinden iyi olduğu anlamına geliyor.
- **İlke:** Sakin bir kâğıt zemin; tek cesur öğe kutulanmış net. Renk yalnızca form baskısı ve durum (artış/düşüş) için kullanılıyor.
- **Risk:** Yuvarlakların anlamı kısa bir açıklama ister (maket bunu gösteriyor). Pembe baskı rengi herkesin zevkine uymayabilir; aynı yapı mavi baskılı bir optikle de kurulabilir.

## B — Ders defteri

Kareli defter, dolma kalem mavisi ve fosforlu kalem.

| Rol | Renk |
|---|---|
| Sayfa ve kare çizgisi | `#FFFFFF` / `#E6ECF5` |
| Mürekkep mavisi | `#1E3A8A` |
| Fosforlu kalem | `#FFE45C` |
| Öğretmen kırmızısı (geride kalan) | `#C8372D` |
| Kurşun (metin) | `#2E3340` |

- **Yazı:** Bricolage Grotesque (karakterli başlık ve rakamlar) ile Atkinson Hyperlegible Next (gövde).
- **İmza öğesi:** Gidişat tek bir büyük cümleyle yazılıyor ("TYT'de yükseliyor") ve ana kelimenin altına fosforlu kalem çekiliyor. Geride kalınan yerler kırmızı kalemle daire içine alınmış gibi işaretleniyor.
- **İlke:** En sıcak ve samimi yön; dili konuşma diline yakın.
- **Risk:** Kareli zemin dikkatli dozlanmazsa kalabalıklaşır; koyu temada defter metaforu zayıflar.

## C — Skor tablosu

Ailelerin çoğunun futboldan tanıdığı lig tablosu ve form durumu dili.

| Rol | Renk |
|---|---|
| Saha yeşili (üst şerit) | `#0F3D2E` |
| Tebeşir (zemin) | `#F4F6F1` |
| Skor sarısı (büyük rakamlar, Ekle) | `#F5B700` |
| Yükseliş / düşüş | `#2E9E62` / `#E0533A` |
| Mürekkep | `#13201A` |

- **Yazı:** Barlow Condensed (skor tabelası rakamları) ile Barlow (gövde).
- **İmza öğesi:** Son 5 deneme, bir takımın son 5 maçı gibi ▲/▼ form çipleriyle gösteriliyor. TYT ve AYT netleri üstte skor tabelası gibi yan yana duruyor.
- **İlke:** Aile için en hızlı okunan yön; "form" kavramı açıklama gerektirmiyor.
- **Risk:** Rekabetçi ve "maç" havası taşıyor; sınav kaygısı yaşayan bir öğrenci için baskı hissettirebilir. Koyu şerit ekranın üst kısmını ağırlaştırıyor.

## Öneri

**A (Optik form):** Konuya en özgü ve en sakin yön.

C'nin ▲/▼ form çipleri aileler için çok okunaklı; A'da dolu/boş yuvarlakların yanına ▲/▼ işaretleri eklenerek bu güç de alınabilir. Hangi yön seçilirse seçilsin, koyu tema, 44 px dokunma hedefleri ve azaltılmış hareket desteği o yönün renk değerleriyle yeniden kurulacak.
