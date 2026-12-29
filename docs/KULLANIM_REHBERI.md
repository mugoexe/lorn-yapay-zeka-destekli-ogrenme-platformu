# LORN 3.4.1 kullanım rehberi

İlk dersinizde bir biyoloji notu ekleyecek, yanıtı kaynakta doğrulayacak ve üç kartla tekrar yapacaksınız. Bu örnek için PDF, API anahtarı veya dil modeli gerekmez.

| Başlangıç | Çalışma araçları | Ayarlar |
| --- | --- | --- |
| [Kurulum ve hesap](#kurulum) | [PDF ve Studio](#studio) | [Yapay zekâ ve Ollama](#yapay-zeka) |
| [İlk ders](#ders) | [Notlar](#notlar) | [Yedekleme](#yedek) |
| [Üç bilgi kartı](#kartlar) | [Test ve tekrar](#tekrar) | [Sorun giderme](#yardim) |

[Görünüm](#gorunum) · [Sınıflar ve gruplar](#siniflar) · [Proje ana sayfası](../README.md)

<a id="kurulum"></a>
## Kurulum ve ilk hesap

1. [İşletim sisteminize uygun paketi indirin](../README.md#indir) ve dosyaya çift tıklayın. M serisi Mac’lerde **Apple Silicon**, Intel işlemcili Mac’lerde **Intel** sürümünü seçin. Yayıncı imzası ve sistem gereksinimleri için [kurulum rehberine](../V3.4.1-KURULUM.md) bakın.
2. LORN’u açın. **Devam et** ile ilerleyin. Bilgisayarınızda Ollama kurulu değilse kutuyu kaldırabilirsiniz. Sihirbaz model indirmez.
3. **Kurulumu tamamla → LORN’u aç** adımlarını izleyin. Sihirbaz mevcut bir veritabanı bulursa onayınızla yedekler.
4. İlk kullanımda **Kayıt Ol**’u seçin. Adınızı, e-posta adresinizi ve en az sekiz karakterli, harf ve rakam içeren parolanızı girin. **Hesap Oluştur**’a basın. Aynı kurulumda zaten bir hesabınız varsa **Giriş Yap**’ı kullanın.

<details>
<summary>İlk açılışta Ollama seçeneği nerede?</summary>

![Sihirbazın ikinci adımında yerel Ollama tercihi](resimler/v340/tercihler.png)

</details>

<a id="gorunum"></a>
## Açık ve koyu görünüm

Üst çubukta güneş veya ay simgesine basın. **Sıcak Kâğıt** açık renkli varsayılan temadır. **Koyu Kâğıt** grafit zemin, krem yazı ve açık yeşil düğmeler kullanır. Seçiminiz anında uygulanır ve bu cihazda saklanır. Dar pencerede ikinci seçeneğe ulaşmak için tema listesini aşağı kaydırabilirsiniz.

| Sıcak Kâğıt | Koyu Kâğıt |
| --- | --- |
| ![Açık temada Kaynak Defteri](resimler/v341/defter-acik.png) | ![Koyu temada Kaynak Defteri](resimler/v341/defter-koyu.png) |

Önceki açık temalar Sıcak Kâğıt ile, koyu temalar Koyu Kâğıt ile açılır. Aşağıdaki ders örneklerinde ve kurulum adımlarında önceki sürümden görseller de bulunur.

<a id="ders"></a>
## İlk dersinizi oluşturun

### 1. Kısa bir not ekleyin

**Kaynak Defterleri → + Yeni Not Defteri Oluştur** yolunu izleyin. Deftere **Biyoloji · Hücre ve enerji** adını verin ve **Oluştur**’a basın.

**+ Not oluştur**’u seçin. Başlığa **Fotosentez** yazın. İçerik alanına aşağıdaki paragrafı yapıştırın.

```text
Bitkilerde fotosentez kloroplastlarda gerçekleşir. Klorofil ışık enerjisini soğurur. Bitki, ışık enerjisini kullanarak su ve karbondioksitten şeker üretir. Bu süreçte oksijen açığa çıkar.
```

**Kaynağı Ekle**’ye basın. Sol sütunda **Fotosentez** kutusu işaretli olmalı. Kaynaklar bölümünde **1 / 1 seçili** yazdığını kontrol edin.

### 2. Bir soru sorun ve yanıtı doğrulayın

Ortadaki sohbet kutusuna **Bitkilerde fotosentez nerede gerçekleşir?** yazın ve Enter’a basın.

![Seçili Fotosentez kaynağı ve yanındaki 1 numaralı atıfla birlikte yanıt](resimler/v340/defter.png)

Yerel motorla bu örnekte **“Bitkilerde fotosentez kloroplastlarda gerçekleşir.”** yanıtını aldık. Yanıtın yanındaki **1** düğmesine tıklayın. **Kaynak Doğrulama ve Sayfa Kesiti** penceresinde başlığın *Fotosentez* olduğunu ve cümlenin notunuzla eşleştiğini kontrol edin.

<details>
<summary>Kaynağın tamamını nasıl okurum?</summary>

**Alıntının tamamını oku** ile cümlenin çevresindeki metni inceleyin. Kısa bir alıştırma için **Bu alıntıyla çalış · 3 soru** düğmesini kullanabilirsiniz.

![Kaynak Doğrulama penceresinde örnek cümle ve alıştırma düğmesi](resimler/v340/atif.png)

</details>

<a id="kartlar"></a>
### 3. Üç kartla tekrar yapın

Üst çubuktaki mavi **+** düğmesiyle yeni bir bilgi kartı seti açın. **Set Başlığı** alanına **Hücre ve enerji** yazın. **CSV / Metinden Toplu İçe Aktar**’ı seçin ve üç satırı birlikte yapıştırın.

```text
Kloroplast,Fotosentezin gerçekleştiği organel
Klorofil,Işık enerjisini soğuran pigment
Oksijen,Fotosentez sırasında açığa çıkan gaz
```

1. **Kartları Sete Ekle**’ye basın. Terim ve tanımların doğru sütunlarda olduğunu kontrol edip **Seti Oluştur**’u seçin.
2. Setin **Bilgi Kartları** modunu açın. İlk terimin tanımını hatırlamaya çalışın. Kartı çevirmek için karta tıklayın veya **Boşluk** tuşuna basın.
3. Yanıtınızı **Tekrar Et**, **Zor**, **İyi** veya **Kolay** ile değerlendirin. **1–4** tuşları aynı sırayla çalışır. Düğmelerin altındaki süre, kartın ne zaman tekrar sorulacağını gösterir.

![Hücre ve enerji setindeki üç karttan ilki ve dört tekrar aralığı](resimler/v340/kart.png)

Daha sonra **Bilgi Kartları** bölümünden seti yeniden açabilirsiniz. Kendi PDF’nizden kart üretmek için [Studio](#studio) bölümüne geçin.

<a id="studio"></a>
## PDF ile çalışma ve Studio

1. Defterde **+ Kaynak ekle**’ye basın ve bir PDF, TXT veya Markdown dosyası seçin. Varsayılan dosya sınırı 20 MB’tır. Taranmış PDF’lerde metin tanıma (OCR) en fazla 20 tarama sayfasını işler.
2. Yükleme tamamlanınca yalnızca bu derste kullanacağınız kaynakları işaretleyin. İki metni karşılaştırmak istiyorsanız ikisini de seçin.
3. **Özet türü** menüsünden **Kısa**, **Detaylı**, **Bağlantılı ders**, **Akademik** veya **Sınava hazırlık** seçin. **Seçili Kaynaklardan Ders Özeti Çıkar**’a basın.
4. Yanıttaki numaralı atıfları açın. PDF kaynaklarında **PDF’de sayfayı aç** ile özgün sayfayı inceleyin. Özellikle tarama yoluyla okunan sayıları, birimleri ve formülleri kontrol edin.

**Daha odaklı yanıt almak için** soruda konuyu ve istediğiniz biçimi belirtin. Konuyu değiştirirken **Yeni konu**’ya basın.

| Hedef | Örnek soru |
| --- | --- |
| Bir terimi ayırt etmek | Klorofil ve kloroplast arasındaki farkı iki cümleyle açıkla. |
| İki haftanın notlarını karşılaştırmak | İki kaynağın fotosentezle ilgili ortak noktalarını ve yalnızca birinde geçen ayrıntıları tabloya yaz. |
| Sınava hazırlanmak | Yalnızca ışık enerjisinin rolü hakkında üç kısa soru hazırla. Cevapları en sona ekle. |

### Hangi Studio aracını seçmeliyim?

| İhtiyaç | Araç |
| --- | --- |
| Konuyu dinlemek veya görsellerle izlemek | **Sesli Özet** veya **Videolu Özet** |
| Anlatım hazırlamak | **Slayt Sunusu** |
| Kavramlar arasındaki ilişkileri görmek | **Zihin Haritası** |
| Önemli bilgileri bir arada incelemek | **Raporlar** veya **İnfografik** |
| Bilgiyi hatırlamaya çalışmak | **Bilgi Kartları** |
| Kendini sınamak | **Test** |

Sağ paneldeki aracı seçin. Ses, video ve taranmış belgeler için kurulumunuzda ek sistem araçları gerekebilir. Sonucu **Üretilen Materyaller** altında tekrar açabilirsiniz. **Test** için önce zorluk ve soru hedefini belirleyin. Doğrulanabilen içerik azsa soru sayısı hedeften düşük kalabilir. Kart taslağında kaynakları kontrol edip yalnızca çalışmak istediğiniz kartları işaretleyin ve **Seçilenleri onayla ve başla**’ya basın.

<a id="notlar"></a>
## Notlarınızı düzenleyin

Sorulara yanıt aranırken kullanılacak metinleri defterdeki **+ Not oluştur** ile ekleyin. Kendi yorumlarınız için **Notlarım**’ı kullanın.

- **Yanıtı saklamak için** yanıtın altındaki **Not Sayfasına Aktar**’ı seçip **Aktar ve Sayfayı Aç**’a basın. Sayfadaki kaynak defteri bağlantısıyla derse dönebilirsiniz.
- **Okurken yazmak için** defterin üst kısmındaki **Yan Yana Not Tut**’u seçin. Mevcut bir sayfayı seçin veya **Bu Defter İçin Not Sayfası Aç**’a basın. Araçlara dönmek için **Studio Paneline Dön**’ü kullanın.
- **Bağımsız bir sayfa için** sol menüden **Notlarım → Yeni Sayfa**’yı açın. Boş blokta `/` yazıp blok türünü seçin. Sayfalar arasında bağlantı kurmak için `[[` yazın. Kapatmadan önce **Cihaza Kaydedildi** durumunu bekleyin.

<a id="tekrar"></a>
## Test, yanlış defteri ve günlük tekrar

1. Set içinden **Test**’i açın. Soru sayısını ve türlerini ayarlayıp **Testi Başlat**’a basın.
2. Hatırlayamadığınız bir soruda **Bilmiyorum**’u seçin. **Testi Bitir ve Değerlendir**’e basıp sonuç ekranındaki **Yanlış defterime** bağlantısını açın.
3. **Bugün** ekranında bir süre seçip **Tura başla**’ya tıklayın. Önce kendi cevabınızı düşünün, sonra **Cevabı göster**’i seçip kendinizi değerlendirin.
4. **Sonraki kontrol** tarihini kontrol edin. Kartı tekrar çalışmak önceki sınav puanını değiştirmez. **Gelişimim** ekranında süre seçip **Bana plan hazırla** ile yeni bir çalışma planı alabilirsiniz.

<details>
<summary>Günlük tur ve yanlış defteri nasıl görünür?</summary>

![Bugün ekranında bir yanlış ve iki yeni karttan oluşan günlük tur, sonraki kontrol tarihi ve yanlış defteri](resimler/bugun.png)

</details>

<a id="siniflar"></a>
## Sınıflar ve çalışma grupları

Davet koduyla katılmak için sınıfı açan kişiyle aynı LORN sunucusunda oturum açmanız gerekir. İki ayrı bilgisayardaki bağımsız yerel kurulumlar birbirinin kayıtlarını göremez.

| Rol | Yapılacak işlem |
| --- | --- |
| Öğrenci | **Sınıflar** bölümündeki **Davet kodu** alanına eğitmenin verdiği kodu girin ve **Katıl**’ı seçin. Arkadaşlarınızla çalışmak için **Çalışma Grupları**’ndan grup oluşturabilirsiniz. |
| Eğitmen | **Sınıflar → + Yeni Sınıf Oluştur**’u seçin. **Davet Kodunu Kopyala** ile kodu alıp öğrencilerinizle paylaşın. Sınıfta **+ Materyal Ata**’yı açın. Kütüphaneden içeriği seçip **Sınıfa Ata**’ya basın. |
| Yönetici | Yönetim panelinde **Kullanıcılar ve Kota** bölümünden hesap rollerini ve kotaları kontrol edin. |

Kayıt ekranında rol seçimi yoktur. Ayrıntılar için [rol ve sınıf yetkilerine](alfa-raporlari/YETKILER.md) bakın.

<a id="yapay-zeka"></a>
## Yapay zekâ ve Ollama ayarları

Sol menünün altındaki **Ayarlar ve KVKK → Yapay Zekâ Motoru Seçimi** bölümünü açın.

| Seçenek | Ne zaman kullanılır? |
| --- | --- |
| **LORN Yerleşik Motor** | Kurulumun varsayılan motoruyla başlamak istediğinizde. Varsayılan yerel kurulumda ayrıca API anahtarı gerekmez. |
| **Yerel Ollama** | LORN’un çalıştığı bilgisayarda kurulu bir sohbet modelini kullanmak istediğinizde. |
| **Google Gemini** | Kendi Gemini API anahtarınızla çalışırken. |
| **OpenAI / Groq / OpenRouter / LM Studio** | OpenAI uyumlu bir hizmetin model adını, servis adresini ve gerekiyorsa anahtarını girmek için. |

Bulut sağlayıcısı seçerseniz isteğiniz ve işlenen kaynak parçaları ilgili hizmete gönderilebilir. Kişisel veya paylaşma izniniz olmayan belgeleri yüklemeden önce sağlayıcı ayarını kontrol edin. API anahtarınızı ekran görüntüsünde ya da GitHub’da paylaşmayın.

### Masaüstünde yerel modeli bağlayın

1. **Yerel Ollama**’yı seçin. Ollama kuruluysa modellerin listelenmesini bekleyin. **Yerel Modelleri Tara** ile listeyi yenileyebilirsiniz.
2. Bir sohbet modeli seçin. Örneğin `qwen2.5:3b` kullanılabilir. `embeddinggemma` gibi gömme modelleri metin benzerliği içindir. Sohbet için listedeki bir metin üretim modelini seçin.
3. **Bağlantıyı Test Et**’e basın. Başarı mesajında seçtiğiniz modelin adını kontrol edin. Bu işlem tercihinizi kaydetmez.
4. **AI Tercihini Uygula**’ya basın. Ayarları yeniden açarak seçiminizi kontrol edin.

<details>
<summary>Örnek bağlantı testi</summary>

![V3.2.0 masaüstünde Ollama üç model buldu ve qwen2.5:3b bağlantısı doğrulandı](resimler/ollama.png)

</details>

<a id="yedek"></a>
## Verilerinizi koruyun

- **Hesap verilerini dışa aktarmak için** **Ayarlar ve KVKK → Tüm Verilerimi JSON İndir**’i kullanın. Bu dosya kişisel verilerinizi incelemenizi sağlar.
- **Masaüstünde veritabanı yedeği almak için** yönetici hesabıyla **Ayarlar ve KVKK → Anlık Veritabanı Yedeği Al**’ı seçin. Yedek cihazdaki diğer hesapların verilerini de içerir. Güvenli bir konumda saklayın.
- **Geri yükleme tüm hesapları etkiler.** Önce güncel bir yedek alın. Tarihi kontrol edip **Geri yükle**’yi onaylayın. LORN’u kapatıp yeniden açtığınızda yedek geri yüklenir. Bu aşamaya kadar **Geri yüklemeyi iptal et**’i kullanabilirsiniz.
- **Bilgisayar değiştirirken** uygulamayı tamamen kapatın. PDF’leri, görselleri ve anahtarları da korumak için [işletim sisteminize ait LORN veri dizinini](../V3.4.1-KURULUM.md) bütünüyle güvenli bir konuma kopyalayın. Tek başına veritabanı yedeği medya dosyalarını kapsamaz.

<a id="yardim"></a>
## Sorun giderme

| Belirti | İlk kontrol |
| --- | --- |
| Kaynaklardan yanıt alamıyorum. | Soldaki kutulara ve seçili kaynak sayısına bakın. Kaynakta geçen tek bir terimle kısa bir soru deneyin. |
| PDF özeti eksik veya sayılar yanlış. | İlgili sayfada metnin seçilip seçilemediğini kontrol edin. Uzun taramaları daha küçük bölümlere ayırın veya gerekli paragrafı **+ Not oluştur** ile ekleyin. |
| Ollama “Servis Bekleniyor” diyor. | Servis adresini boşaltıp **Yerel Modelleri Tara**’ya basın. Otomatik tarama 11439 ve 11434 portlarını kontrol eder. Özel adres yazdıysanız servisinizin o adreste çalıştığını doğrulayın. |
| Modeller listeleniyor ama bağlantı testi başarısız. | Kurulu bir sohbet modelini listeden seçin. İlk yüklemenin tamamlanmasını bekleyin. |
| Sınıf oluşturma veya yedek düğmesi görünmüyor. | Sınıf için eğitmen veya yönetici rolünü, veritabanı yedekleri için masaüstü kurulumunu ve yönetici rolünü kontrol edin. |
| Bugünkü planım boş. | Yeni bir set oluşturun veya tekrar tarihi gelene kadar mevcut setten çalışın. |

Sorun sürerse [GitHub’da bir bildirim açın](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/issues/new). Sürümü, işletim sistemini, izlediğiniz adımları ve hata mesajını ekleyin. E-posta adreslerini, anahtarları ve özel ders içeriklerini gizleyin.

[İlk derse dön](#ders) · [Proje ana sayfası](../README.md) · [Kaynak koddan çalıştırma](../README.md#gelistirme) · [Eski Linux kurulumları](../V3.3.0-TAURI.md)
