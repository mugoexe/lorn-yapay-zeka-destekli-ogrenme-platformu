# LORN V3 · Kaynak Defteri Alfa 10 ile NotebookLM karşılaştırması

**Karar önerisi** — Alfa 11’de önce öğrencinin hangi kaynaktan çalıştığını doğrulayabilmesini, doğru geri bildirim almasını ve kaldığı yerden devam etmesini sağlayalım. Beş işin ilk ikisi güvenilirliği, sonraki üçü çalışma deneyimini hedefliyor. Bu belge geliştirme planıdır. Uygulama hâlâ Alfa 10 sürümünde.

## İncelemenin sınırı

- LORN tarafında `347867b` sürümünün kodunu, açık defterin kontrollerini, [Alfa 10 deney raporunu](KAYNAK-DEFTERI-ALFA10.md) ve [yereldeki gerçek ders çıktılarını](storage/alfa10/karsilastirma.html) inceledim. HTML dosyası yerel bir çalışma çıktısıdır. Yeni deneyleri geçici SQLite defterlerinde yaptım.
- Google, NotebookLM’in adını [Gemini Notebook olarak değiştirdi](https://workspaceupdates.googleblog.com/2026/07/notebooklm-now-gemini-notebook.html). Aşağıda tanıdık adını kullandım. Özellikleri Google’ın güncel yardım sayfalarından doğruladım. Erişim paket, dil, yaş, cihaz ve dağıtım aşamasına göre değişebilir.
- Google’a dosya göndermedim. Aynı PDF’lerle iki üründe kör karşılaştırma yapılmadı. Bu nedenle Google’ın Türkçe yanıtlarının daha doğru olduğu, LORN’un daha hızlı çalıştığı veya belirli bir puana ulaştığı sonucuna varamayız.

## Alfa 10 gerçekte ne kadar ilerledi?

Önceki yerel deney sekiz PDF, 344 sayfa, 12 defter ve sürüm başına 144 çıktı içeriyor. Dil modeli kapalıydı. İkinci yarıya atıf veren rapor sayısı 0/8’den 8/8’e yükseldi. Karışık üç kaynaklı sınavın atıfları bir belgeden üç belgeye çıktı. Önceki altı yapay soruda 1/6 olan başarı 6/6 oldu. Bunlar Alfa 9 ile Alfa 10 arasındaki ölçümler.

**API dersinde öğrenciye etkisi.** 42 sayfalık derste raporun son atfı 15. sayfadan 35. sayfaya ilerledi. Alfa 10, 33. sayfada Retry ve 35. sayfada Idempotency tanımlarını veriyor. Bir öğrenciye bu iki kavramı birlikte kullanmayı öğretecek bir sonraki adım, zaman aşımından sonra isteği yinelemenin hangi durumda aynı işlemi iki kere oluşturabileceğini sordurmak ve iki sayfayı birlikte göstermek. Bu, Alfa 11 için örnek hedef. Belgede bulunmayan senaryo ayrıntıları öğretim örneği olarak işaretlenmeli.

**Soru çeşitliliği.** Kayıtlı HTML’deki altı yapay zekâ sunumunun 60 orta seviye sorusunu yeniden saydım. 45 soruda aynı “Bu örnekte hangi kavram uygulanıyor?” kalıbı kullanılmış. API’de 7/10, prompt tasarımında 8/10, araç çağırma, RAG ve modern yapay zekâ derslerinin her birinde 10/10. Bu oran yalnızca burada görüntülenebilen 60 soru için geçerli. Aynı soru kökü her sorunun yanlış olduğunu göstermez.

API dersinin ikinci sorusunda örnek HTTPS üzerinden gönderilen isteği anlatıyor. Seçeneklerde hem HTTPS hem HTTP var, anahtar HTTP. Tanım ipucu HTTP’yi işaret ediyor ama örnek HTTPS’i de makul kılıyor. Bu tür soruları tek doğru cevap, çeldirici kalitesi ve gerekçe açısından ayrıca değerlendirmek gerekiyor.

## Özellik karşılaştırması

| Öğrencinin yapmak istediği iş | LORN V3 Alfa 10 | NotebookLM’de doğrulanan özellik | Kalan iş |
|---|---|---|---|
| Ders malzemesi eklemek | PDF, TXT, Markdown, yapıştırılan metin, web ve YouTube. Arayüzde 20 MB ve en fazla 20 tarama sayfası için yerel OCR belirtiliyor. | [Kaynaklar](https://support.google.com/gemininotebook/answer/16215270?hl=en) arasında DOCX, PPTX, CSV, görsel, ses ve Drive var. Yüklenen dosya için 200 MB veya 500 bin sözcük sınırı belirtiliyor. | Özellikle öğretmenlerin özgün PPTX ve DOCX dosyalarını PDF’ye çevirmeden kullanabilmesi. |
| Yeni kaynak bulmak ve güncel tutmak | Bilinen adresi ekleme ve içerik sürümünü doğrulama var. | [Hızlı arama, Deep Research ve Drive eşitlemesi](https://support.google.com/gemininotebook/answer/16215270?hl=en) var. YouTube için herkese açık altyazılı video gerekiyor. | Önce açık yenileme ve sürüm farkı. Sonra kullanıcının onayladığı keşif sonuçlarını içe aktarma. |
| Yanıtı yönlendirmek | Dört özet türü, konu hafızası ve alıntı üzerinden öğretmen yardımı var. | [Sohbet](https://support.google.com/gemininotebook/answer/16179559?hl=en) öğrenme rehberi, özel rol, uzunluk ve kaynak seçimi sunuyor. | Hedef sınıf, anlatım düzeyi ve odak konusunu sohbet ve Studio’da birlikte kullanmak. |
| Kanıtı bulmak | Alıntı, kaynak sürümü, sayfa bağlantısı ve seçilen belgelerden kaçına atıf yapıldığı görülebiliyor. | [Atıflar](https://support.google.com/gemininotebook/answer/16179559?hl=en) metin ve görselleri kapsıyor. Alıntı özgün bağlamında açılabiliyor. | PDF’yi uygulama içinde ilgili bölümü vurgulayarak açmak. Görsel, tablo hücresi ve sayfa kanıtını ayırmak. |
| Farklı belgeleri birlikte yorumlamak | Çoklu özet ve sayısal çelişki kontrolü var. Ayrı karşılaştırma aracı iki belgeyi, belge başına ilk 500 parçayı ve öne çıkan alıntıları kullanıyor. | [Kaynak seçen sohbet](https://support.google.com/gemininotebook/answer/16179559?hl=en) ve [atıflarıyla dışa aktarılabilen veri tabloları](https://support.google.com/gemininotebook/answer/16206563?hl=en) var. | İddia başına kaynak, tarih, birim ve çelişki nedenini tek tabloda göstermek. Google’ın çelişkileri daha iyi çözdüğü ölçülmedi. |
| Tablo ve grafik çalışmak | Sayfa seçilerek tablo, sütun, çizgi, pasta grafiği ve yaklaşık değerler incelenebiliyor. | [Sohbet](https://support.google.com/gemininotebook/answer/16179559?hl=en) görsel kanıt kullanabiliyor, grafik ve indirilebilir dosya üretebiliyor. | Analiz sonuçlarının doğrudan sohbete ve sorulara dayanak olması. Ölçümün yaklaşık olduğunu korumak. |
| Notlarla yeniden çalışmak | Yapıştırılan metin kaynak oluyor. Kaydedilen sohbet yanıtları son mesajlardan süzülüp kısa önizleme olarak listeleniyor. | [Notlar](https://support.google.com/gemininotebook/answer/16262519?hl=en) seçilebilir kaynağa dönüştürülüp Studio’da kullanılabiliyor ve Docs’a aktarılabiliyor. | Kalıcı, aranabilir notlar. Model yanıtını bağımsız kanıt gibi göstermeden özgün atıflarla kullanmak. |
| Sınava hazırlanmak | Kolay, orta, zor, hedef soru sayısı, seçenek gerekçesi, yanlışları yeniden çözme var. Hızlı testin cevapları pencereyle birlikte kapanıyor. | [Kartlar ve sınavlar](https://support.google.com/gemininotebook/answer/16958963?hl=en) açıklama, ilerleme kaydı, kaçırılan kartlara dönüş ve CSV aktarımı sunuyor. | Hızlı test oturumunu saklamak, yanlışın nedenine göre yeni bir soru üretmek. |
| Tekrar planlamak | Onaylı setlere geçiş, SM-2 aralıklı tekrar, adaptif öğrenme ve yazdırılabilir sınav mevcut. | [Kart çalışması](https://support.google.com/gemininotebook/answer/16958963?hl=en) bilinen ve kaçırılan kartları ayırıyor. | LORN’un mevcut tekrar planını defterin içinde görünür kılmak. Öğrenme kazanımını gecikmeli testle ölçmek. |
| Sesli çalışmak | Türkçe konuşma metni, tarayıcıda seslendirme ve MP3 var. | [Sesli özet](https://support.google.com/gemininotebook/answer/16212820?hl=en) farklı anlatım biçimleri sunuyor. Etkileşimli katılım İngilizce Deep Dive ile sınırlı. | Türkçe süre ve odak seçimi, bölümden kaynağa dönüş. Ses doğallığı için kör dinleme. |
| Video ve sunum hazırlamak | Videolu özet, tarayıcıda sesli sahne oynatıyor. Slayt görüntüleyicisi ve Markdown raporu var. | [Videoda](https://support.google.com/gemininotebook/answer/16454555?hl=en) anlatım ve görünüm seçenekleri, [slaytlarda](https://support.google.com/gemininotebook/answer/16757456?hl=en) revizyon ve PDF indirme var. | Önce sayfa bağlantılarını koruyan slayt düzenleme ve PDF. İndirilebilir video sonraki aşama. |
| Birlikte çalışmak | Açık veya sınıfla sınırlı paylaşım var. Defteri sahibi ve yönetici düzenliyor. Kişisel sohbet ve Studio geçmişi ayrılıyor. | [Paylaşım](https://support.google.com/gemininotebook/answer/16206563?hl=en) görüntüleyici, düzenleyici ve koşullara bağlı kullanım istatistiklerini kapsıyor. | Ortak eğitmen, sınıf için seçilmiş materyal ve kişisel cevapları göstermeyen ilerleme özeti. |

## Yeni deneyler

### Büyük defterlerde iki görünürlük sorunu

1. Geçici bir deftere servis üzerinden 51 metin ekledim. Yeniden yüklenen çalışma alanı ilk 50 kaynağı gösterdi. Özet için seçili parçaları getiren işlev 51 farklı kaynak döndürdü. 51. belge kullanıcıya görünmeden işleme girebiliyor. Bu deney nihai özette 51. kaynağa mutlaka atıf verileceğini göstermez.
2. Aynı kullanıcıya ait 81 mesajlık örnek bir geçmiş oluşturdum. Yalnızca en eski mesajı sabitledim. Veritabanında bir kayıtlı not, çalışma alanının döndürdüğü son 80 mesajda sıfır kayıtlı not vardı. Not silinmemişti. Studio geçmişi de tek sorguda son 25 çıktıyla sınırlı.

İlgili kod [çalışma alanı sorgusu](../../src/features/notebook-studio/service.ts#L426), [not listesi](../../src/features/notebook-studio/notebook-workspace.tsx#L99), [seçilen parçalar](../../src/server/documents/retriever.ts#L89) ve [Studio geçmişi](../../src/features/notebook-studio/studio-service.ts#L340) içinde.

### On yeni Türkçe soru

Her soru için bağımsız defter oluşturdum, metinleri ekleyip sohbet bağlamını sıfırladım. Bu turda dil modeli kapalıydı. Aşağıdaki örnekleri zor durumları bulmak için seçtim. Bunlardan genel doğruluk oranı çıkarılamaz.

| Deney | Gözlenen sonuç | Yorum |
|---|---|---|
| İki kaynakta aynı söz dizimiyle Kuzey istasyonu için 18 ve 23 derece | İki atıfla çelişki | Beklenen davranış |
| Yalnızca ikinci cümlede “Kuzey istasyonunda sıcaklık” yerine “Sıcaklık Kuzey istasyonunda” | Kanıt yetersiz | Aynı çelişki kaçtı |
| Tek cümlede 18 derece ve yüzde 52 nem, soru sıcaklık | Kanıt yetersiz | İki ölçüm ayrı ele alınmalı |
| Yalnızca sıcaklık verilirken nem soruldu | Kanıt yetersiz | Doğru çekimserlik |
| 10 Mayıs için açıkça verilen sıcaklık | 18 derece ve atıf | Beklenen davranış |
| İp 150 cm, soru metre cinsinden | Kanıt yetersiz | Birim dönüştürme eksik. 150 cm ve 1,5 m birlikte gösterilebilir |
| “Atölye Nisan’da yüz yüze düzenlenecek.” Soru hangi şehirde olduğu | Aynı cümleyi atıfla döndürdü | Şehir bilgisi yok. Yanıt bunu belirtmeliydi |
| Aynı cümlede Nisan yerine Bursa | Bursa’da ifadesini içeren doğru alıntı | Beklenen davranış |
| 2025 yılında merkez kampüsteki öğrenci sayısı | 120 kişi ve atıf | Beklenen davranış |
| “Sıcaklık 18 derece değildi” ve aynı kayıtta 23 dereceye düzeltme | Kaynaklar çelişiyor | Reddedilen değer, geçerli bir gözlem gibi sayılmış |

**Neden önemli?** [Ölçüm kuralları](../../src/server/ai/measurements.ts) bazı durumlarda yalnız bir sayı içeren cümleleri alıyor. Çelişki için sayıdan önceki sözcüklerin sırasına duyarlı. Yer tespiti büyük harf ve ek biçimini de kullanıyor. [Yanıt üretiminde](../../src/server/ai/provider.ts#L151) bu katman kesin bir karar verdiğinde dil modeline yeniden sorulmuyor. Modeli büyütmek tek başına bu hataları çözmez. Model açıkken aynı örnekleri ayrıca ölçmek gerekir.

### Otomatik testler

| Koşu | Geçti | Başarısız | Atlandı |
|---|---:|---:|---:|
| İlk koşu, yerel modele erişimin kısıtlı olduğu ortam | 63 | 2 | 3 |
| Yerel model erişimi açık, tek test işçisi | 62 | 3 | 3 |
| Model kapalı, tek test işçisi | 62 | 0 | 6 |
| Model açık, iki ilgili test dosyası, varsayılan test süresi 60 saniyeye çıkarıldı | 4 | 1 | 0 |

Koşular örtüşüyor. Model açıkken anlamsal arama geçti. İki kaynak testi ilk denemede 5 saniye sınırını aştı. Yeniden denemede yaklaşık 10,3 ve 4,6 saniyede tamamlandı. Model açıkken [ikinci özetin önbellekten gelmesi beklentisi](../../tests/faz6-notebook-rag.test.ts#L144) tekrar başarısız oldu. [Üretim kodu](../../src/server/ai/provider.ts#L274) doğrulanamayan model çıktısı için yerel yanıta dönüldüğünde sonucu bilinçli olarak önbelleğe almıyor. [Alternatif yanıta dönüş testi](../../tests/notebook-model-fallback.test.ts) bu davranışı bekliyor. Hatalı koşunun ilk yanıtını kaydetmeden asıl neden kesinleştirilemez. Ürün davranışını değiştirmeden önce testte yanıt yolu ve süre ayrı kaydedilmeli.

Üç dosya bağımlı deney için gerçek ders dizini veya ölçüm dosyaları tanımlanmadı. Sekiz PDF’lik önceki deney yeniden çalıştırılmadı. Model kapalı koşuda modele bağlı üç test daha atlandı.

~~~sh
LORN_NOTEBOOK_AI=0 npm test -- tests/notebook tests/faz6-notebook-rag.test.ts tests/faz7-studio.test.ts tests/sources-v3.test.ts --maxWorkers=1 --minWorkers=1 --testTimeout=60000
LORN_NOTEBOOK_AI=1 npm test -- tests/notebook tests/faz6-notebook-rag.test.ts tests/faz7-studio.test.ts tests/sources-v3.test.ts --maxWorkers=1 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm test -- tests/faz6-notebook-rag.test.ts tests/sources-v3.test.ts --testTimeout=60000 --maxWorkers=1 --minWorkers=1
~~~

## Alfa 11 için beş geliştirme ve kabul ölçütleri

Bunlar önerilen hedeflerdir. Henüz elde edilmiş sonuçlar değildir.

| Sıra | Geliştirme | Tamamlandığını nasıl anlayacağız? |
|---|---|---|
| 1 · Kritik | **Kaynak seçimini ve geçmişi tutarlı yap.** Sayfalama, tüm seçimi gösteren sayaç, ayrı sabit not sorgusu ve eski Studio çıktılarına erişim ekle. Kaynaksız kalan çıktıları işaretle. | 51 ve 100 kaynakta görülebilen seçili kimlikler ile üretime gidenler aynı. 81 ve 250 mesajdan sonra ilk sabit not açılıyor. 26. çıktı bulunuyor. İki kullanıcı birbirinin özel notlarını görmüyor. |
| 2 · Kritik | **Türkçe kanıt kontrolünü güçlendir.** Her ölçümü konu, değer, birim, tarih, konum ve olumlu ya da olumsuz ifadeyle eşleştir. Düzeltmeyi çelişkiden ayır. Yeterli bilgi yoksa eksik alanı açıkla. | Yukarıdaki on örnek iki modda da doğru. Ek olarak önceden görülmemiş 60 soruda en az 54 doğru karar ve geçerli dayanak. Eksik bilgi, çelişki ve yanıtlanabilir soru grupları ayrı raporlansın. |
| 3 · Yüksek | **Birden çok kaynaktan gerekçeli ders anlatımı üret.** Tanım, bağlantı, uygulama, karşı örnek ve kaynak sınırını ayır. Karşılaştırmada her iddiayı ilgili belgedeki bölüme bağla. | API dersinde Retry ve Idempotency bağlantısı iki doğru sayfadan açılıyor. Üç ve altı belgeli iki yükleme sırasında ortak, farklı ve kanıtsız iddialar doğru ayrılıyor. 30 iddianın en az 28’i bağımsız incelemede destekleniyor. |
| 4 · Yüksek | **Gerekçeli ve çeşitli sınav oluştur.** Kavram, uygulama, hata bulma ve karşılaştırma sorularını karıştır. Tanım ipucunu isteğe bağlı aç. Yanlış seçeneklerin neden uygun olmadığını senaryo üzerinden açıkla. | Yeterli kaynaklı 10 soruda en az üç düşünme biçimi, aynı kökten en fazla dört soru. Üç dersten 30 soruyu iki eğitmen bağımsız incelesin. En az 27’sini ikisi de tek doğru cevaplı ve öğretici bulsun. |
| 5 · Yüksek | **Kaldığın yerden devam et.** Hızlı testin sorusunu ve cevaplarını sakla. Yanlış kavramı özgün sayfaya, kişisel nota ve mevcut SM-2 tekrarına bağla. Öğrencinin notuyla kaynağın ifadesini ayır. | 7. soruda kapanan sınav aynı kullanıcıda doğru konumdan ve eski yanıtlarıyla devam ediyor. Kaynak değişince eski deneme ayrı tutuluyor. Bir yanlış, aynı kavram için yinelenen kart oluşturmadan tekrar planına girebiliyor. |

**Sürüm öncesi teknik kontrol** — Model yanıtı, yerel çıkarım ve başarısız modelden dönüş ayrı ölçülsün. Doğrulanmış özet tekrarında önbellek kullanılmalı. Doğrulanamayan yanıttan sonra sistem yeniden denemeli. Zaman aşımı ve başarı oranı birlikte izlenmeli. Test süresini artırmak tek başına performans iyileşmesi sayılmamalı.

**Daha sonraki işler** — PPTX ve DOCX, görsel ve ses yükleme, dış kaynak keşfi, Drive eşitlemesi, ortak düzenleme, slayt revizyonu, video indirme ve etkileşimli ses. Bu sırayı ders PDF’leriyle çalışan Türkçe konuşan öğrenciyi önceliklendirerek öneriyorum. Bir ekip araştırma aracı hedeflenirse kaynak keşfi ve işbirliğinin önceliği yükselir.

## Sonraki karşılaştırmayı nasıl adil yaparız?

Aynı sekiz ders dosyasını ve geliştirmede görülmemiş iki dersi kullan. Yalnızca paylaşım izni olan dosyalarla, aynı kaynak seçimi, Türkçe talimat, yanıt uzunluğu ve temiz sohbet geçmişiyle iki ürünün çıktısını al. Gerçek kullanıcı notlarını gönderme. LORN’da model açık ve kapalı çıktıları ayrı tut. Dış web araştırmasını iki üründe de kapsam dışı bırak.

İki eğitmen ürün adlarını görmeden doğruluk, kanıtın iddiayı desteklemesi, anlaşılabilirlik ve öğreticiliği ayrı puanlasın. Yanıtsız bırakılması gereken soruları ayrı say. Öğrencinin bir hafta sonraki hatırlama başarısını ve atıftan doğru sayfayı bulma süresini de ölç. Bu veriler toplanmadan genel bir 9,5/10 puanı vermek yanıltıcı olur.

