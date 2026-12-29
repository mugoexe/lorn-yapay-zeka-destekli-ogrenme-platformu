# LORN V3 · Resimli kullanım kılavuzu

### LORN 3.4.0 indir

[Windows x64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-windows-x64-setup.exe) · [Mac · Apple Silicon](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-macos-arm64.pkg) · [Mac · Intel](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-macos-x64.pkg) · [Fedora x86-64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/lorn-3.4.0-2.x86_64.rpm) · [Ubuntu amd64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/lorn_3.4.0-2_amd64.deb)

[Resimli kurulum ve testler](../V3.4.0-KURULUM.md) · [Sürüm notları](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/tag/v3.4.0) · [SHA256SUMS](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/SHA256SUMS)

> Windows ve macOS paketlerinde doğrulanmış yayıncı imzası yoktur. Kurulum sırasında sistem uyarısı alabilirsiniz.
>
> [Tauri kurulumu, V3.2.0’dan geçiş ve test sonuçları](../V3.3.0-TAURI.md) · [İlk dersi deneyin](#ders)


<!-- Depo ana sayfası için docs/KULLANIM_REHBERI.md ile birlikte güncelleyin. -->

Bu rehberde kısa bir biyoloji notunu kaynak olarak ekleyecek, bir sorunun yanıtını metinde doğrulayacak ve üç kartla ilk tekrar turunu başlatacaksınız. Örneği denemek için PDF, API anahtarı veya yerel dil modeli gerekmez.

[Kurulum](#kurulum) · [İlk ders](#ders) · [PDF ve Studio](#studio) · [Notlar](#notlar) · [Kartlar](#kartlar) · [Test ve tekrar](#tekrar) · [Sınıflar](#siniflar) · [Yapay zekâ](#yapay-zeka) · [Yedekleme](#yedek) · [Sorun giderme](#yardim)

> **Sürüm bilgisi**
>
> Güncel kurulum adımları [V3.4.0 rehberindedir](../V3.4.0-KURULUM.md). Görseller V3.2.0'dan alınmıştır. GitHub'dan indirdiğiniz kaynak kodunun sürümünü [package.json](../package.json) dosyasındaki `version` alanından kontrol edebilirsiniz. Bağımsız Linux paketi ve otomatik Ollama taramasıyla ilgili farklar aşağıda belirtilmiştir.

<a name="kurulum"></a>
## Kurulum ve ilk hesap

**LORN zaten kuruluysa** uygulama menüsünden **LORN**’u açın. İlk kez kullanıyorsanız **Kayıt Ol**’a tıklayın. Adınızı, e-posta adresinizi ve en az sekiz karakterli, harf ve rakam içeren parolanızı girip **Hesap Oluştur**’u seçin. Mevcut hesabınız varsa **Giriş Yap**’ı kullanın.

<details>
<summary><strong>GitHub'dan kaynak kodunu indirdim</strong></summary>

Git, Node.js 22 ve npm kurulu bir terminalde aşağıdaki komutları çalıştırın. Projeyi daha önce indirdiyseniz proje klasörünü açıp <code>npm ci</code> satırından başlayın.

```bash
git clone https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu.git
cd lorn-yapay-zeka-destekli-ogrenme-platformu
npm ci
node scripts/init-v3.mjs
npm run db:generate
npx prisma migrate deploy
npm run build
npm start
```

Terminali açık tutun ve [LORN’u tarayıcıda açın](http://127.0.0.1:3300). Daha sonra aynı klasörde `npm start` ile tekrar başlatabilirsiniz. Sunucuyu durdurmak için terminalde **Ctrl+C** kullanın.

Linux masaüstü kısayolu için derleme tamamlandıktan sonra aynı dizinde `npm run desktop:install` çalıştırın. Uygulama menüsünden **LORN**’u açın. Tarayıcı sunucusu ve masaüstü kurulumu farklı veritabanlarını kullanabilir. Çalışmalarınıza aynı kurulumdan devam edin.

</details>

<details>
<summary><strong>Elimde V3.3.0 Linux x64 kurulum paketi var</strong></summary>

Bu adımlar bağımsız <code>.run</code> paketi ve ona ait <code>SHA256SUMS</code> dosyası içindir. GitHub'ın kaynak kod ZIP'i ayrı bir dağıtımdır. Linux x86-64 üzerinde WebKitGTK 4.1, GTK 3, Bash, GNU tar, zstd, flock ve grafik oturumu gerekir.

Açık notlarınızın kaydedildiğini kontrol edip LORN’u kapatın. İki dosyayı aynı klasöre koyun. O klasörde terminal açıp şu komutu çalıştırın.

```bash
sha256sum -c SHA256SUMS && bash LORN-3.3.0-linux-x64.run
```

Kurulum bitince LORN’u menüden başlatın. V3.2.0’dan geçişte mevcut hesabınızla tekrar giriş yapın. Paket sürümünü `~/.local/bin/lorn --version` komutuyla görebilirsiniz.

</details>

<a name="ders"></a>
## İlk dersinizi oluşturun

1. Sol menüde **Kaynak Defterleri → + Yeni Not Defteri Oluştur**’u seçin. Deftere **Biyoloji · Hücre ve enerji** adını verip **Oluştur**’a basın.
2. **+ Not oluştur**’u seçin. Kaynak başlığına **Fotosentez** yazın. Aşağıdaki metni içerik alanına yapıştırın.

   > Bitkilerde fotosentez kloroplastlarda gerçekleşir. Klorofil ışık enerjisini soğurur. Bitki, ışık enerjisini kullanarak su ve karbondioksitten şeker üretir. Bu süreçte oksijen açığa çıkar.

3. **Kaynağı Ekle**’ye basın. Solda **Fotosentez** kutusunun işaretli olduğunu kontrol edin.
4. Ortadaki sohbet alanına **Bitkilerde fotosentez nerede gerçekleşir?** yazıp gönderin.
5. Yanıttaki **1** numaralı atfı açın. “Kloroplastlarda” yanıtını kaynağın ilk cümlesiyle karşılaştırın.

![Solda seçili Fotosentez kaynağı, ortada numaralı atıfla yanıt, sağda sekiz Studio aracı](../docs/resimler/kaynak-defteri.png)

**Kaynak Defterleri** içinde **+ Not oluştur** ile eklediğiniz metin, sorulara yanıt aranırken kullanılır. Kendi yorumlarınızı ayrı tutmak için [Notlarım](#notlar) bölümünü kullanın.

<a name="studio"></a>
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

Sağ paneldeki aracı seçin. Sonucu **Üretilen Materyaller** altında tekrar açabilirsiniz. **Test** için önce zorluk ve soru hedefini belirleyin. Doğrulanabilen içerik azsa soru sayısı hedeften düşük kalabilir. Kart taslağında kaynakları kontrol edip yalnızca çalışmak istediğiniz kartları işaretleyin ve **Seçilenleri onayla ve başla**’ya basın.

<a name="notlar"></a>
## Notlarınızı düzenleyin

- **Yanıtı saklamak için** yanıtın altındaki **Not Sayfasına Aktar**’ı seçip **Aktar ve Sayfayı Aç**’a basın. Sayfadaki kaynak defteri bağlantısıyla derse dönebilirsiniz.
- **Okurken yazmak için** defterin üst kısmındaki **Yan Yana Not Tut**’u seçin. Mevcut bir sayfayı seçin veya **Bu Defter İçin Not Sayfası Aç**’a basın. Araçlara dönmek için **Studio Paneline Dön**’ü kullanın.
- **Bağımsız bir sayfa için** sol menüden **Notlarım → Yeni Sayfa**’yı açın. Boş blokta `/` yazıp blok türünü seçin. Sayfalar arasında bağlantı kurmak için `[[` yazın. Kapatmadan önce **Cihaza Kaydedildi** durumunu bekleyin.

<a name="kartlar"></a>
## Üç kartla ilk çalışma turu

1. Ana sayfadaki günlük çalışma planında **Set oluştur**’a basın. Set başlığına **Hücre ve enerji** yazın.
2. **Metinden Toplu** seçeneğini açın. Her satırda önce terim, sonra virgül ve tanım olacak şekilde örneği yapıştırın.

   ```text
   Kloroplast,Fotosentezin gerçekleştiği organel
   Klorofil,Işık enerjisini soğuran pigment
   Oksijen,Fotosentez sırasında açığa çıkan gaz
   ```

3. **Kartları Sete Ekle**’ye basın. Üç satırı kontrol edip **Seti Oluştur**’u seçin. Daha sonra bu sete sol menüdeki **Bilgi Kartları** bölümünden ulaşabilirsiniz.
4. Setin **Bilgi Kartları** modunda ilk terimi okuyun. Tanımı hatırlamaya çalışın, ardından karta tıklayın veya **Boşluk** tuşuna basın.
5. Yanıtınızı **Tekrar Et**, **Zor**, **İyi** veya **Kolay** ile değerlendirin. **1–4** tuşları aynı sırayla çalışır. Düğmelerin altındaki süre, o kartın ne zaman tekrar sorulacağını gösterir.

![Kloroplast kartının ön yüzü ve dört değerlendirme seçeneği](../docs/resimler/kart.png)

<a name="tekrar"></a>
## Test, yanlış defteri ve günlük tekrar

1. Set içinden **Test**’i açın. Soru sayısını ve türlerini ayarlayıp **Testi Başlat**’a basın.
2. Hatırlayamadığınız bir soruda **Bilmiyorum**’u seçin. **Testi Bitir ve Değerlendir**’e basıp sonuç ekranındaki **Yanlış defterime** bağlantısını açın.
3. **Bugün** ekranında bir süre seçip **Tura başla**’ya tıklayın. Önce kendi cevabınızı düşünün, sonra **Cevabı göster**’i seçip kendinizi değerlendirin.
4. **Sonraki kontrol** tarihini kontrol edin. Kartı tekrar çalışmak önceki sınav puanını değiştirmez. **Gelişimim** ekranında süre seçip **Bana plan hazırla** ile yeni bir çalışma planı alabilirsiniz.

![Bugün ekranında bir yanlış ve iki yeni karttan oluşan günlük tur, sonraki kontrol tarihi ve yanlış defteri](../docs/resimler/bugun.png)

<a name="siniflar"></a>
## Sınıflar ve çalışma grupları

Davet koduyla katılmak için sınıfı açan kişiyle aynı LORN sunucusunda oturum açmanız gerekir. İki ayrı bilgisayardaki bağımsız yerel kurulumlar birbirinin kayıtlarını göremez.

| Rol | Yapılacak işlem |
| --- | --- |
| Öğrenci | **Sınıflar** bölümündeki **Davet kodu** alanına eğitmenin verdiği kodu girin ve **Katıl**’ı seçin. Arkadaşlarınızla çalışmak için **Çalışma Grupları**’ndan grup oluşturabilirsiniz. |
| Eğitmen | **Sınıflar → + Yeni Sınıf Oluştur**’u seçin. **Davet Kodunu Kopyala** ile kodu alıp öğrencilerinizle paylaşın. Sınıfta **+ Materyal Ata**’yı açın. Kütüphaneden içeriği seçip **Sınıfa Ata**’ya basın. |
| Yönetici | Yönetim panelinde **Kullanıcılar ve Kota** bölümünden hesap rollerini ve kotaları kontrol edin. |

Kayıt ekranında rol seçimi yoktur. Ayrıntılar için [rol ve sınıf yetkilerine](../docs/alfa-raporlari/YETKILER.md) bakın.

<a name="yapay-zeka"></a>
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

![V3.2.0 masaüstünde Ollama üç model buldu ve qwen2.5:3b bağlantısı doğrulandı](../docs/resimler/ollama.png)

**V3.1 kullanıyorsanız** çalışan servis adresini kendiniz girin. Standart Ollama adresi `http://127.0.0.1:11434`, LORN’un başlattığı yerel servisin adresi `http://127.0.0.1:11439` olabilir. V3.1’de bağlantı testi kayıtlı tercihi kullandığı için önce **AI Tercihini Uygula**, ardından **Bağlantıyı Test Et**’i seçin.

<a name="yedek"></a>
## Verilerinizi koruyun

- **Hesap verilerini dışa aktarmak için** **Ayarlar ve KVKK → Tüm Verilerimi JSON İndir**’i kullanın. Bu dosya kişisel verilerinizi incelemenizi sağlar.
- **Masaüstünde veritabanı yedeği almak için** yönetici hesabıyla **Ayarlar ve KVKK → Anlık Veritabanı Yedeği Al**’ı seçin. Yedek cihazdaki diğer hesapların verilerini de içerir. Güvenli bir konumda saklayın.
- **Geri yükleme tüm hesapları etkiler.** Önce güncel bir yedek alın. Tarihi kontrol edip **Geri yükle**’yi onaylayın. İşlem yeniden başlatıldığında uygulanır. Bu aşamaya kadar **Geri yüklemeyi iptal et**’i kullanabilirsiniz.
- **Bilgisayar değiştirirken** uygulamayı tamamen kapatın. PDF’leri, görselleri ve anahtarları da korumak için [işletim sisteminize ait LORN veri dizinini](../V3.4.0-KURULUM.md) bütünüyle güvenli bir konuma kopyalayın. Tek başına veritabanı yedeği medya dosyalarını kapsamaz.

<a name="yardim"></a>
## Sorun giderme

| Belirti | İlk kontrol |
| --- | --- |
| Kaynaklardan yanıt alamıyorum. | Soldaki kutulara ve seçili kaynak sayısına bakın. Kaynakta geçen tek bir terimle kısa bir soru deneyin. |
| PDF özeti eksik veya sayılar yanlış. | İlgili sayfada metnin seçilip seçilemediğini kontrol edin. Uzun taramaları daha küçük bölümlere ayırın veya gerekli paragrafı **+ Not oluştur** ile ekleyin. |
| Ollama “Servis Bekleniyor” diyor. | Servis adresini boşaltıp **Yerel Modelleri Tara**’ya basın. Otomatik tarama 11439 ve 11434 portlarını kontrol eder. Özel adres yazdıysanız servisinizin o adreste çalıştığını doğrulayın. |
| Modeller listeleniyor ama bağlantı testi başarısız. | Kurulu bir sohbet modelini listeden seçin. İlk yüklemenin tamamlanmasını bekleyin. V3.1’de testten önce tercihi kaydedin. |
| Sınıf oluşturma veya yedek düğmesi görünmüyor. | Sınıf için eğitmen veya yönetici rolünü, veritabanı yedekleri için masaüstü kurulumunu ve yönetici rolünü kontrol edin. |
| Bugünkü planım boş. | Yeni bir set oluşturun veya tekrar tarihi gelene kadar mevcut setten çalışın. |

Sorun sürerse [GitHub’da bir bildirim açın](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/issues/new). Sürümü, işletim sistemini, izlediğiniz adımları ve hata mesajını ekleyin. E-posta adreslerini, anahtarları ve özel ders içeriklerini gizleyin.

[Proje ana sayfasına dön](../README.md)
