# LORN V3 · Kaynak Defteri Alfa 14 ve NotebookLM

**Alfa 15 için ilk iş, bulunan sayfadan öğrenciye verilen yanıta kadar geçen aşamaları düzeltmek.** Model kapalı izleme koşusunda, yanıtı belgelerde bulunan 38 sorunun hepsinde gerekli sayfalar ilk üç aday içindeydi. Son yanıtta yalnız 22 soruda hedef sayfa kümesi eksiksiz ve fazlasız gösterildi. Bunların 9’u tam yanıt aldı. Bir sayfanın aday listesinde bulunması, doğru cümlenin veya hücrenin seçildiği anlamına gelmiyor.

[Yanıtları incele](storage/alfa15/inceleme.html) · [CSV](storage/alfa15/yanitlar.csv) · [Tekrar deneyi](storage/alfa15/deney.zip) · [Alfa 14 sonuçları](KAYNAK-DEFTERI-ALFA14.md)

Google, NotebookLM’i [Gemini Notebook adıyla sürdürüyor](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/). LORN sonuçları yerel deneylere ve kod incelemesine, Google sütunu resmî belgelere dayanır. Google’a dosya yüklenmedi. Google’a aynı sorular sorulmadı. İki ürünün doğruluk, hız veya Türkçe doğallık sıralaması bu veriden çıkarılamaz. Google tarafında plan, dil, yaş, cihaz, bölge ve dağıtım aşaması erişimi etkileyebilir.

## 1. Aynı PDF’lerde soru değişince ne oluyor?

Alfa 14’ün önceki 76 yerel yanıtını yeniden ürettim. Metinler ve atıf sayfaları önceki kayıtlarla aynı çıktı. Önceki testte tam kabul edilmiş 30 hedefi seçip farklı Türkçe ifadelerle tekrar sordum. Bazı sorularda dosya adını veya işlem ipucunu kaldırdım. Ayrıca 8 yeni işlem ve 8 cevapsız soru ekledim. Bu, zor örneklere ağırlık veren bir denemedir. Rastgele kullanıcı trafiği veya bağımsız öğretmen değerlendirmesi değildir.

| Soru grubu | Tam | Kısmi | Yetersiz | Tam hedef sayfa kümesi |
|---|---|---|---|---|
| Eski ifadeler, eşlenen kontrol | 30/30 | 0 | 0 | 30/30 |
| Yeni ifadeler, tek kurgusal belge | 3/16 | 5 | 8 | 11/16 |
| Yeni ifadeler, çoklu belge | 1/6 | 2 | 3 | 1/6 |
| Yeni ifadeler, sekiz gerçek ders | 5/8 | 0 | 3 | 6/8 |
| Yeni ifadelerin toplamı | 9/30 | 7 | 14 | 18/30 |
| Yeni hesap ve koşullu tablo soruları | 0/8 | 1 | 7 | 4/8 |
| Yanıtlanabilen yeni soruların tümü | 9/38 | 8 | 21 | 22/38 |

**Kaynakta bulunmayan bilgi** · Sekiz sorudan beşinde doğru çekimserlik görüldü. Kalan üçünde bağışla gelen renkli fotoğraf sayısı yerine tüm renkli fotoğraflar, son vapur yerine ilk vapur ve 13 Ekim yerine 12 Ekim yanıtlandı. Öğrenciye yakın ama farklı bir bilgiyi kaynaklı göstermek özellikle riskli.

**Tekrar ve ölçüm yöntemi** · V3 3.0.0-alpha.14 ile aynı kaynak kodu, dört kurgusal ders ve sekiz gerçek PDF kullanıldı. Dosya özetleri, soru metinleri ve beklenenler denemeden önce sabitlendi. Her grupta geçici SQLite ve ayrı defter kullanıldı. Her soruda sohbet bağlamı sıfırlandı. İki ayarda 46 farklı soru ve altışar ters yükleme tekrarıyla toplam 104 yanıt kaydedildi. Her iki ayarda da aynı tamlık dağılımı görüldü. Çoklu belge grubunda altı yanıtın metni ve sayfaları ters sırada da aynı kaldı. Ters sıra puanlara tekrar katılmadı.

**Puanlama** · Tam yanıt beklenen unsurları ve ilgili kaynakları kapsar. İstenen koşul, ikinci görev veya işleme ait gerekli bir unsur eksikse kısmi, farklı ölçü ya da sonuç verildiyse yetersiz sayıldı. Örneğin izin kuralını söyleyip eğitim kullanımına da uygulanacağını belirtmeyen yanıt kısmi kabul edildi. Cevapsız sorularda açık çekimserlik ve ilgisiz atıf olmaması arandı. İçeriği tek değerlendirici puanladı. Kayıt ve sayfa eşleşmeleri programla kontrol edildi. Eşleşen aday sayfa aynı sayfadaki doğru parçayı garanti etmez.

**Model etkisi** · Yerel Qwen2.5 7B açıkken 46 benzersiz sorunun 15’i ders kurallarından, 16’sı kanıt yetersizliği yolundan döndü. 14 model önerisi doğrulamayı geçemedi ve yerel çıktı gösterildi. Bir model yanıtı doğrudan kabul edildi. Modelin açık olması her sorunun modele gönderildiği anlamına gelmiyor. Bu sonuç tek başına model kalitesini ölçmüyor.

### Tek değişkenle yapılan beş ek kontrol

| Soru değişikliği | Gözlenen etki | Sonuç |
|---|---|---|
| Yazılım → program | İki kısa soruda da Nar geldi. Daha konuşma dilindeki 1. soruda bulunamadı. | Tek başına eş anlamlı sözcük eksikliği açıklamıyor. |
| Öğrenci bileti → öğrenci abonmanı | İki soruda da 18 TL bilet ücreti geldi. | Hizmet türü doğrulanmalı. |
| Sıcaklık ortalaması → yalnız pozitif sıcaklıklar | İkisinde de 3 °C. Filtreli sonuç 5,5 °C olmalı. | Filtre işleme uygulanmadı. |
| Toplam maliyet → Yaz ve Güz toplamı | 450 TL’den doğru biçimde 330 TL’ye geçti. | Adı verilen satır seçimi korunmalı. |
| İki belge adını kaldırma | 12 ve 14 Ekim çelişkisinden sadece 14 Ekim kaldı. | Dosya adları olmadan ikinci dayanak aranmalı. |

## 2. NotebookLM ile 16 alanda karşılaştırma

| Alan | LORN Alfa 14 | Google’ın belgelediği işlev | LORN için karar |
|---|---|---|---|
| 01 · Ders dosyaları | PDF, TXT, Markdown, yapıştırılan metin, web ve YouTube. Metinsiz sayfalarda yerel OCR. | [Kaynaklar](https://support.google.com/gemininotebook/answer/16215270?hl=en) PPTX, DOCX, CSV, ses, görüntü, Drive belgeleri ve diğer biçimleri de kapsıyor. | Sunumu PDF’ye çevirme zorunluluğunu kaldırmak için ilk ek biçim PPTX olsun. |
| 02 · Kaynak güncelliği | Seçilen kaynağın sürümü ve belge parmak izi denetleniyor. | [Drive eşitleme](https://support.google.com/gemininotebook/answer/16215270?hl=en) kaynak değişimini aktarabiliyor. Önceden üretilen çıktılar kendiliğinden güncellenmiyor. | Sürüm kontrolünü koru. Değişiklikten etkilenen kartları ve özetleri listele. |
| 03 · Araştırma | Kullanıcının sağladığı bağlantılar ve seçili kaynaklar üzerinden çalışıyor. | [Fast Research ve Deep Research](https://support.google.com/gemininotebook/answer/16215270?hl=en) araştırma ve kaynak ekleme akışları sunuyor. | Web ve ders kanıtını ayrı, açık kullanıcı seçimleriyle yönet. |
| 04 · Soruyu anlama | Aynı hedeflere farklı ifadelerle 9/30 tam yanıt. | [Google’ın arama açıklaması](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) karmaşık soruların daha küçük sorgulara ayrıldığını belirtiyor. | **Alfa 15-1** · Türkçe istekleri ve koşulları çözümle. |
| 05 · Atıf | Orijinal sayfa, tam metin ve alıntı vurgusu var. Eski 30 kısa konumdan 28’i, 30 uzun tanımın tümü eşleşti. | [Sohbet](https://support.google.com/gemininotebook/answer/16179559?hl=en) metin ve görsellerden alıntı ile bağlama dönüş sağlıyor. | **Alfa 15-2** · İddianın hangi ifadeden çıktığını doğrula. |
| 06 · Belirsizlik | Kanıt yokluğunda durabiliyor. Yakın tarih ve hizmetlerde 3/8 hatalı yanıt var. | [Google yardım sayfası](https://support.google.com/gemininotebook/answer/16179559?hl=en) kaynakla sınırlı yanıtları ve yanılma ihtimalini açıklıyor. | Kaynak dışı alanı açıkça adlandır. Her iki ürün için de aynı test gerekli. |
| 07 · Tablolar ve matematik | Adı verilen satırlarda hesap, basit birimler ve bazı ağırlıklı örnekler var. Yeni sekiz işlemde tam yanıt yok. | [Hesaplama](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) için kod çalıştırma belgelenmiş. | **Alfa 15-3** · Hücre, koşul, payda ve birim takibi. |
| 08 · Çoklu belge | Açık dosya adlarıyla bazı karşılaştırmalar başarılı. Yeni altı soruda tek tam yanıt var. | [Kaynak seçimi](https://support.google.com/gemininotebook/answer/16179559?hl=en) ve [sorgu birleştirme](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) mevcut. | **Alfa 15-4** · Dosya adı olmadan aynı olaya bağlan. |
| 09 · Kişisel çalışma | Yanlış sınıfı, ikinci senaryo, kayıtlı ilerleme ve özel tekrar kartı var. | [Etkileşimli çalışma](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) özet, slayt, soru ve kartı birleştiriyor. | **Alfa 15-5** · Tek alıntıdan kazanım bazlı derse geç. |
| 10 · Sınav | Kişisel çalışma üç türü destekliyor. Studio soruları hâlâ tek doğru seçenek indeksi saklıyor. | [Soru biçimleri](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) kısa cevap, çoklu seçim ve boşluk doldurmayı da içeriyor. | Ortak puanlama var. Studio’da soru ve deneme şemasını da birleştir. |
| 11 · Öğretmen | Defter sahibi eğitmen veya yönetici eşdeğer yanıtları belirleyebilir. Sınıf erişimi var. | [Sınav yardımı](https://support.google.com/gemininotebook/answer/16958963?hl=en) ve [kullanım analizi](https://support.google.com/gemininotebook/answer/16206563?hl=en) belgeleniyor. | Öğretmen onaylı Türkçe yanıt anahtarını ve kavram bazlı başarıyı öne çıkar. |
| 12 · Notlar | Öğrenci yanıtı kaydedip kişisel not tutabiliyor. Defter notunu doğrudan seçili kanıta dönüştürme akışı bulamadım. | [Kaynak olarak not](https://support.google.com/gemininotebook/answer/16262519?hl=en) sohbet, atıf ve Studio’ya dahil edilebiliyor. | Öğrenci yorumu açıkça etiketlenmeli. Modelin kendi çıktısı özgün kaynak sayılmamalı. |
| 13 · Dışa aktarma | Markdown raporu ve MP3 indirme var. | [Studio dışa aktarma](https://support.google.com/gemininotebook/answer/16206563?hl=en) Docs, Sheets ve ayrı atıf sekmesi sunuyor. | Hesaplama altyapısından sonra atıflı CSV ve çalışma sayfası ekle. |
| 14 · Sunum ve video | Slayt ve sahne görüntüleme var. | [Planı gözden geçirme](https://blog.google/innovation-and-ai/products/gemini-notebook/co-create-slides-videos/) ile üretimden önce konu, sıra ve görünüm değiştirilebiliyor. | Taslak seçimi, sahne sırası ve öğretmen onayını sonraki aşamaya al. |
| 15 · Ses ve görsel anlatım | Yerel Türkçe ses, MP3, infografik ve zihin haritası var. | [Google Workspace duyurusu](https://workspaceupdates.googleblog.com/2026/12/) çok konuşmacılı ses betası ve çizgi anlatımı tanıtıyor. Sürükleyici ses için 18 yaş kısıtı var. | Mevcut sesi koru. Bu çalışmada yeni dinleme testi yapılmadı. |
| 16 · Etkileşimli araçlar | Hazır analiz ve çalışma görünümleri sunuluyor. | [Etkileşimli siteler](https://workspaceupdates.googleblog.com/2026/11/) web üzerinde yetişkin kullanıcılara duyuruldu. | Önce öğretmen denetimli zaman çizelgesi ve karşılaştırma tablosu. |

## 3. Alfa 15 için önerdiğim beş geliştirme

### 1 · Öğrencinin istediği bilgiyi ve koşulları ayır

“Kaç dakika” ve “ne kadar zaman” aynı süre isteğine ulaşmalı. Soru birden fazla cümle içerdiğinde her alt görev, kişi, eylem, zaman, birim, dışlama ve sıra korunmalı. Öğrenci “hangi dört bileşen?” derse yanıtın sonunda dört bileşenin gerçekten bulunduğu denetlenmeli.

Kodda src/server/ai/passage.ts 58–73 sözcükleri dört karaktere indiriyor. relationships.ts 204 ve sonrasında bazı görevler “ve” ile ayrılıyor. contextual-math.ts 92–96 süre ve ortalama soruları için belirli sözcükleri arıyor. Bu kuralların önüne yapılandırılmış bir istek çözümlemesi eklenebilir. Önceki doğru yanıtlar gerileme kontrolü olarak kalmalı.

**Kabul** · 30 farklı anlatımda en az 27 tam yanıt, gerçek derslerde en az 7/8. Aynı hedef için ayrıca geliştiricinin önceden görmediği sorular hazırlanmalı. Örnekleri doğrudan eşleyen kurallar yeterli kabul edilmemeli.

### 2 · Her iddiayı son yanıttan önce kanıtıyla doğrula

“Son vapur” ile “ilk vapur”, “13 Ekim” ile “12 Ekim”, “bilet” ile “abonman” ayrılmalı. Önce tarihi, varlığı ve istenen alanı doğrula. Eksikse ilgili belge içinde yeniden ara. Yine bulunamazsa eksik bölümü açıkça belirt. Örneğin “Kaynak ilk vapurun 06.45’te kalktığını söylüyor. Son vapurun saati belirtilmemiş.”

src/server/ai/provider.ts 219–261 yerel kararı model çağrısından önce veriyor. 320–344 civarındaki doğrulama model önerisi için çalışıyor. Yerel ve geri dönüş yanıtları da iddia ve kanıt uyumu açısından aynı son kontrolden geçmeli. Modelden yalnızca eksik alt görevi, sınırlı kanıtla yeniden çözmesi istenmeli. Alıntıdan kesin kart oluşturma da bu kararı kullanmalı.

**Kabul** · Sekiz cevapsız soruda 8/8 doğru çekimserlik ve iki ayarda da sıfır yanlış tarih veya hizmet. Önceki 12/12 korunmalı. Tekrar aramasından sonra her alt görev ya kanıtlanmalı ya da eksik işaretlenmeli. Erişimi iptal edilen veya sürümü değişen kaynaklardan yeni atıf ve kart üretilmemeli.

### 3 · Tablo ve sözel problemleri denetlenebilir işlemlere çevir

İşlemi seçmeden önce filtreyi, sıralama sütununu, okunacak ikinci sütunu, pay ve paydayı belirle. Örneğin en yüksek hasar adedi Güney’de 4, en yüksek oran Batı’da 3/16 = %18,75. Pozitif sıcaklıklarla sınırlı nem ortalaması (55 + 40) / 2 = %47,5. Kopya başına maliyet 450 TL / 100 adet = 4,50 TL/adet. Öğrenciye seçilen satırları, formülü ve dayanakları göster.

src/server/ai/quantities.ts 58–118 sütun adlarını ve satır seçimlerini arıyor. Eşleşen adlandırılmış satır bulunmayınca bütün tablo kullanılabiliyor. contextual-math.ts ve src/features/notebook-studio/analysis.ts aynı hücre kimliği ve ölçü modelini paylaşmalı. Anlaşılamayan filtrede tüm tabloya sessizce dönülmemeli. Sıfır payda, yinelenen satır, boş hücre ve farklı birimler ayrıca sınanmalı.

**Kabul** · Yeni hesaplarda en az 7/8 tam yanıt, önceki 16/16 korunsun. Ölçü, payda veya filtre uyuşmazlığına rağmen kesin sayısal sonuç verme sıfır olmalı. Ek tablolar satır ve sütun sırası değiştirilerek de denenmeli.

### 4 · Dosya adlarını bilmeden belgeleri birleştir

Kullanıcı belgenin adını hatırlamasa bile “Poyraz sergisi” etrafındaki bütün seçili kaynaklardan tarihleri bul. Önce aynı olay ve alanı eşleştir. Sonra tarih, kapsam, revizyon ve istisnaları karşılaştır. Her iddiaya kendi kaynağını bağla. Destek bulunmadığında daha geç tarihi otomatik seçme.

src/server/ai/relationships.ts 157–159 özel birleştirme yoluna geçmek için iki ad eşleşmesi arıyor. 15–51 civarında kaynak başına en yüksek puanlı tek ifade ve aynı tarih ön eki etkili. contextual-math.ts 8 iki belge adı ve belirli bir toplam sözcüğü arıyor. İkinci arama olay ve özellik üzerinden yürümeli. Belge adı yardımcı ipucu olmalı.

**Kabul** · Altı çoklu belge sorusunda iki yükleme sırasının her birinde en az 5/6 tam yanıt. Çelişki ve yağış çıkarımı iki doğru dayanakla zorunlu. Dosyalar yeniden adlandırıldığında ve ilgisiz üçüncü bir duyuru eklendiğinde de sonuç tutarlı olmalı.

### 5 · Kişisel çalışmayı Studio ve öğretmen değerlendirmesiyle tamamla

Bir ders içindeki yanlışları kavram ve beceriye bağla. Açıklama, kaynak satırı, farklı örnek ve gecikmeli tekrar aynı çalışma akışında yer alsın. Öğretmen anahtarına uymayan ama belirsiz yanıtta öğrenciye açıklama fırsatı ver. İlk deneme ve tekrar başarısı ayrı tutulsun. Yanlış cevaptan sonra yalnızca aynı sözcüğü yeniden sorduran alıştırmaları raporla.

src/features/notebook-studio/feedback.ts ve practice.ts ortak puanlamayı ve eşdeğer yanıtları sağlıyor. src/server/ai/schemas/studio.ts 52 tek doğru seçenek indeksi saklıyor. attempt.ts seçim olaylarıyla çalışıyor. Sürümlü karma soru şeması, önceki sınavları açmayı sürdüren okuma yolu ve öğretmenin düzeltme geçmişi gerekli.

**Kabul** · İki eğitmenin birbirinden bağımsız puanladığı 30 açık cevapta uzlaştırılmış anahtarla en az 27/30 uyum. Eski deneme, yeniden bağlanma, çift gönderimde tek kart, yetkisiz anahtar değişimini reddetme ve öğrenci verilerini kişiye özel tutma testleri geçmeli. Bu hedef henüz ölçülmedi.

## 4. Yayın kararı ve sonraki karşılaştırma

**Öncelik sırası** · İlk iki madde ortak doğrulama katmanını oluşturur. Ardından hesaplamayı ve çoklu kaynak ilişkilerini genişlet. Beşinci maddede doğrulanan yanıtı kişiselleştirilmiş tekrarın temeli yap. PPTX ve CSV kaynak alımı, notları etkin kaynak yapma, Drive eşitlemesi, dışa aktarma ve medya taslağı hâlâ ürün açığı. Bunları ilk beşin arkasına koyma nedenim, mevcut PDF’lerde doğru sayfaya rağmen hatalı yanıtların ölçülmüş olması.

**Sürüm öncesi** · Önceki 76 koşuyu ve bu rapordaki 46 soruyu yeniden çalıştır. Bunlar artık bilinen testler. Ek olarak geliştirmede kullanılmamış dört yeni derste önceden belirlenmiş 40 yanıtlanabilir, 12 cevapsız ve 8 ortak soru kullan. İki bağımsız değerlendirici ürün adını görmeden puanlasın. Hedefler en az 36/40, 11/12 ve her iki sırada 7/8. Hesaplama hatası, yanlış çekimserlik ve gecikme ayrıca raporlansın.

**Google ile birebir deney** · Arşivde yalnızca paylaşılabilir dört kurgusal PDF yer alıyor. İki üründe de yeni sohbet, aynı kaynak seçimi, Türkçe ve yalnızca yüklenen belgeler ile çalış. Standart sohbeti kullan. Hesap türünü ve etkin özellikleri kaydet. Harici kaynak veya hesaplama aracı devreye girerse sonucu ayrı belirt. Her koşuda tam yanıtı, dayanakları ve süreyi kaydet. Google çıktısı elde edilene kadar karşılıklı doğruluk notu verme.
