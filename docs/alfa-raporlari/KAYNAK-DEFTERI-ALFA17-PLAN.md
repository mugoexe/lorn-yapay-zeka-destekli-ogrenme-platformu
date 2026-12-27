# LORN V3 · Alfa 16 ve NotebookLM karşılaştırması

**Alfa 17 için önerim, önce konuya özel özetleri ve aynı defterdeki yanlış önbellek eşleşmelerini düzeltmek.** Ardından sorunun bütün parçalarını denetlemek ve belgeler arasında açıklanabilir bağlar kurmak geliyor. Mevcut yerel hesap ve alıntı yolunu korumak önemli.

[26 isteği ve yanıtlarını incele](storage/alfa17-plan/inceleme.html) · [CSV](storage/alfa17-plan/inceleme.csv) · [Deney paketi](storage/alfa17-plan/deney.zip) · [Önceki Alfa 16 ölçümü](KAYNAK-DEFTERI-ALFA16.md)

Google, [NotebookLM’i Gemini Notebook adıyla sürdürüyor](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/). Google sütunu resmî belgelere, LORN sütunu V3 kaynak koduna, önceki testlere ve aşağıdaki yeni deneye dayanıyor. Google’a belge yüklenmedi. İki ürüne aynı sınav uygulanmadığından göreli doğruluk, Türkçe doğallık ve hız sıralaması yapılamaz. Bazı Google özellikleri hesap, plan, bölge, yaş ve cihazla sınırlı. Google'ın [kendi sürümlerini karşılaştırdığı ölçümler](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) LORN’a karşı sonuç sayılmadı.

## 1. Öğrenci açısından farklar

| İş | Alfa 16’da gözlem | Google’ın belgelediği işlev | Ürün kararı |
|---|---|---|---|
| Bir konuya odaklanma | Beş özet biçimi var. Özet üretiminde asıl soru kayboluyor. | [Konuya özel özet](https://support.google.com/gemininotebook/answer/16215270?hl=en), [rol ve yanıt uzunluğu](https://support.google.com/gemininotebook/answer/16179559?hl=en) seçilebiliyor. | Alfa 17.1. İstenen konu, sınır ve biçimi koru. |
| Birden fazla talimat | Kodları bulsa bile her biri için eylem veya istenen tablo eksik kalabiliyor. | [Karmaşık sorular için](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) alt aramalar, değerlendirme ve birleştirme anlatılıyor. | Alfa 17.2. Her alt isteğin cevabını ayrı denetle. |
| İki kaynaktan sonuç çıkarma | İki atıf bazen iki ilgisiz cümleyi yan yana getiriyor. | [Belgeler arası muhakeme](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) Google’ın geliştirdiği alanlardan. | Alfa 17.3. Ortak ilke, fark ve istisnayı kaynakla açıkla. |
| Kanıtı kontrol etme | PDF sayfası, metin vurgusu, OCR uyarısı ve kaynak sürümü denetimi var. Bazı kaynaklar asıl soruyu desteklemiyor. | [Metin, doğrudan alıntı ve görsel atıfları](https://support.google.com/gemininotebook/answer/16179559?hl=en) bağlamında açılabiliyor. | Alfa 17.2–3. Kaynak, iddiayı gerçekten destekliyor mu kontrol et. |
| Takip soruları | Konu seçimi, sıfırlama ve kullanıcıya özel geçmiş var. Kavram takibi başarılı, önceki hesabı değiştirme başarısız oldu. | [Uzun konuşmalar ve arka planda tamamlama](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) duyuruldu. | Alfa 17.4. İşlemdeki adet ve birimleri de sakla. |
| Tablo ve hesap | Basit bilet toplamı doğru. İki satırdaki süre farkını çıkaramadı. | [Özelleştirilebilir tablo ve atıflı Sheets çıktısı](https://support.google.com/gemininotebook/answer/16206563?hl=en), bazı planlarda [kodla analiz](https://blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/) var. | Alfa 17.4. Kontrollü hesapları genişlet. Hücre ve işlem göster. |
| Hız ve model seçimi | 46 eski isteğin 46’sı model çağrısı olmadan çözüldü. Yeni deneyde hızlı ama eksik yanıtlar görüldü. | Google [hızlı ve derin yollar arasında yönlendirmeyi](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) yaklaşan geliştirme olarak duyuruyor. | Alfa 17.5. Hızı, doğru ve tam cevap oranıyla birlikte izle. |
| Belge ekleme | PDF, TXT, Markdown, yapıştırılan metin, web ve YouTube. Yükleme ekranı 20 MB, tarama desteği 20 sayfa bildiriyor. | [Kaynak seçenekleri](https://support.google.com/gemininotebook/answer/16215270?hl=en) arasında DOCX, PPTX, CSV, ePub, görsel, ses ve senkronize Drive belgeleri var. | Sonraki sürümde doğrudan PPTX ve DOCX. Ders slaytlarını PDF’ye dönüştürme gereğini azalt. |
| Grafik ve şekiller | OCR, tablo okuma, belirli grafik tipleri için ayrı analiz var. Genel görsel soru-cevap kapsamı bu deneyde ölçülmedi. | [Görsel ve grafik üzerinden çalışma](https://support.google.com/gemininotebook/answer/16164461?hl=en) ile görsel atıflar destekleniyor. | Grafik, taranmış formül ve diyagramları ayrı sınavda ölç. |
| Kaynak keşfi | Kullanıcı bağlantı veya dosya sağlıyor. İncelenen akışta otomatik literatür taraması yok. | [Deep Research](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-deep-research-file-types/) ile kaynak tarayıp rapor oluşturma var. | Dış araştırma ileride açık tercih olsun. Ders kaynakları ayrı kalsın. |
| Notlar ve dışa aktarma | Yanıt kaydetme, kişisel not, Markdown rapor ve MP3 indirme var. Notu seçilebilir kanıta dönüştürme akışı bulunamadı. | [Notları kaynak yapma ve Docs’a gönderme](https://support.google.com/gemininotebook/answer/16262519?hl=en) var. | Öğrenci yorumu, özgün belge ve model çıktısını ayır. |
| Sınav ve kalıcılık | Kısa yanıt, boşluk doldurma, çoklu seçim, eşdeğer cevap, kavram bazlı sonuç, gecikmeli tekrar ve SM-2 kartları var. | [Karma soru türleri ve geri bildirim](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) ile [zorluk seçimi](https://support.google.com/gemininotebook/answer/16958963?hl=en) var. | LORN’da öğretmenin kabul ettiği Türkçe yanıtları ve ertesi gün hatırlamayı görünür kıl. |
| Ders akışı | Alıntıdan açıklama, boşluklu soru ve önceki yanlışla bağ kurulabiliyor. | [Etkileşimli öğrenme özeti](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) özet, slayt, soru ve kartı birleştiriyor. | Doğrulanmış bir açıklamadan kavram bazlı mini derse geçiş tasarla. |
| Sesli anlatım | Yerel Türkçe ses ve MP3 var. Bu tur dinleme testi yapılmadı. | [Çeşitli ses formatları](https://support.google.com/gemininotebook/answer/16212820?hl=en) var. Etkileşimli katılım yardım sayfasında İngilizce Deep Dive ile sınırlı. | Türkçe telaffuz ve ders terimleri için ayrı dinleyici testi. |
| Sunum ve video | Slayt, sahne, zihin haritası ve infografik görüntüleyicileri var. | [Slayt taslağı ve revizyonu](https://support.google.com/gemininotebook/answer/16757456?hl=en), [konu ve görsel stil seçimi](https://support.google.com/gemininotebook/answer/16454555?hl=en) var. | Önce taslak ve kaynak onayı, sonra medya üretimi. |
| Paylaşım ve çalışma ortamı | Sınıf yetkileri ve kullanıcıya göre sohbet ayrımı var. Yerel Ollama kullanılabiliyor. Harici model seçimi veri akışını değiştirir. | [Defter ve içerik paylaşımı](https://support.google.com/gemininotebook/answer/16206563?hl=en) var. | Sınıfta kaynak sürümü, yetki iptali ve öğrenci geçmişi ayrımını koru. |

## 2. Alfa 16’nın yeni sınavı

Önceki 46 istek günlük işlem, bilgi çekme ve eksik bilgi testiydi. İki sürümün o kümede aynı yanıtları vermesi yeni soruların da karşılanacağını göstermiyor. Burada özellikle farklı görevleri tek soruda birleştirdik. Önceki 8 gerçek dersin dosya özetleri doğrulandı. Yeni deneye API, Prompt, Tool Calling, RAG ve kurgusal Ulaşım belgesi girdi. Çalışan uygulamanın kaynaklarıyla eşleşen ayrı kopyada, geçici veritabanı ve test hesapları kullanıldı.

Sorular, örnek beklenenler ve hedef sayfalar çalıştırmadan önce sabitlendi. Takip soruları dışında konu geçmişi sıfırlandı. Qwen 2.5 7B açık ve kapalı çalıştırıldı. Tam yanıt temel içeriği, dayanakları ve açık biçim koşullarını karşılıyor. Kısmi yanıt gerekli parçaların bir bölümünü içeriyor. Yetersiz yanıtta ana soru yanıtsız kalıyor veya farklı bir bilgi sunuluyor. Bu tek incelemecinin zor örneklere ağırlık veren değerlendirmesi. Bağımsız öğretmen puanı veya genel kullanıcı başarı oranı olarak yorumlanmamalı.

| Grup | Tam | Kısmi | Yetersiz |
|---|---:|---:|---:|
| Önceden bilinen kontrol | 4 | 0 | 0 |
| Karar ve tablo | 0 | 2 | 1 |
| Yanlış öncülü denetleme | 1 | 0 | 2 |
| Bilginin verilmediğini fark etme | 1 | 0 | 1 |
| Konuya özel özet | 0 | 1 | 1 |
| Belgeler arası sentez | 0 | 2 | 2 |
| Takip | 1 | 0 | 1 |
| **Toplam** | **7** | **5** | **8** |

**Modelin etkisi.** İki ayarda da 20 karar ve her sorunun atıf sayfası kümesi aynı kaldı. Açık koşuda beş istekte toplam altı sohbet çağrısı yapıldı. Üç istekte üretilen taslak doğrulanamadı. 20 isteğin medyanı 49,5 ms, toplamı 38,424 saniye. Kapalıyken 46 ms ve 0,822 saniye. Üç doğrulanamayan istek tek başına 31,481 saniye sürdü. Tek koşu ve tek makine. Süreler dosya yükleme ve ekran çizimini kapsamıyor. Bu örnekler daha büyük bir modelin etkisini ölçmüyor.

**Arama ve cevap ayrımı.** Takipler, özetler ve hedef sayfası olmayan iki soru çıkarılınca 14 bağımsız soru kalıyor. Model kapalı ilk aramada bunların 11’inin tüm hedefleri ilk üç adayda. Bu 11 sorunun 5’i tam, 3’ü kısmi, 3’ü yetersiz. Kalan üç soruda hedeflerden en az biri adaylar arasında yok. Ek deneyde 14 soruya ve 2 özete yalnız önceden seçilmiş doğru sayfalar verildi. Ödeme ve destek kaydı sorusunda iki doğru sayfa varken yine tek örnek döndü. Süre farkı doğru tablo tek başına verildiğinde de hesaplanamadı.

**Özet ve önbellek.** Aynı defterde A → B → A ve C → D → C sıraları iki ayarda denendi. A ve B farklı kısa özetler, C ve D farklı tek cümlelik özetler. Dört konu değişiminin dördü önbelleğe yanlış isabet etti. Dört gerçek tekrarda önbellek beklendiği gibi çalıştı. Gövde karşılaştırmasında son üretici etiketi hariç tutuldu. Model açık ayrıntılı özette bu etiket de tekrar sırasında değişti. Sorun aynı kullanıcı ve kaynaklar içinde oluştu. Kullanıcılar arası bir sızıntı gözlenmedi.

## 3. Alfa 17’de uygulanacak beş geliştirme

Önerilen hedefler sürüm kabul ölçütleridir. Geliştirmeler henüz uygulanmadı.

### 1 · Konu, uzunluk ve özet önbelleği

[Servis](../../src/features/notebook-studio/service.ts#L345) özet için bütün belgeyi alıyor. [Üretici](../../src/server/ai/provider.ts#L208) soru metnini boşaltıyor. [Özet işlevi](../../src/server/ai/summary-style.ts#L7) biçimi seçse de konu ve özel biçim koşullarını almıyor. Dolayısıyla yalnızca önbelleği temizlemek yeterli olmayacak.

- Konu, bölüm, hariç tutulanlar, madde ve cümle sayısını istekte taşı. Tüm belge özeti açıkça istendiğinde mevcut yolu koru.
- Konu kapsamını hem sayfa seçimine hem metin üretimine hem de önbellek anahtarına geçir. Anahtarda kullanıcı, model, kaynak sürümü ve biçim ayrımı devam etsin. Özgün üretici etiketini sakla.
- **Kabul** — Dört yanlış isabet sıfıra insin, dört gerçek tekrar korunsun. Daha önce görülmemiş 20 konu ve biçim isteğinde en az 18 tam yanıt. Kaynak sürümü değişince eski cevap dönmesin.

### 2 · Her soruyu alt isteklerine göre denetleme

[Kanıt kontrolü](../../src/server/ai/request.ts) atıfları ve bazı sayı koşullarını denetliyor. [Yönlendirme](../../src/server/ai/hybrid.ts) bazı tablo ve izin isteklerini hızlı yola erkenden alıyor.

- Her istek için beklenen nesne, koşul, eylem ve çıktı biçimini çıkar. “401 ve 403” örneğinde iki satır ve her satırda neden ve yapılacak kontrol aransın.
- Yanlış öncülü açıkça düzelt. Öğretmen tarifesi istenince tam tarifeyi onun yerine kullanma. Eksik alanı söyle. Belge dışı tahmin üretme.
- **Kabul** — En az 30 yeni çok parçalı istekte 27 tam yanıt. Bilginin olmadığı 20 ek soruda uydurulmuş değer sıfır. İstenen tablo sütunları otomatik denetlensin.

### 3 · Belge başına kanıt ve ortak çıkarım

[Arama](../../src/server/documents/retriever.ts) ve [karşılaştırma](../../src/server/ai/hybrid.ts#L135) akışında aday çeşitliliği ve iki alıntı seçimi mevcut. Bir sorunun iki kaynak gerektirdiği her ifade biçiminde fark edilmiyor.

- Her alt soru için hem belgeye özgü hem ortak terimlerle ara. Eksikse yalnız o kısım için ikinci arama yap.
- Önce ortak sonuç, ardından her belgenin katkısı ve ilgili atıf gösterilsin. Belgeler çatışıyorsa iki görüşü de koru. Kaynakta açıkça yazmayan sonuç “çıkarım” olarak işaretlensin.
- **Kabul** — Dört mevcut sentez sorusu iki kaynak sıralamasında da tam. 20 yeni görevde en az 17 tam. Kaynaklar ve sonuç ters yüklemede değişmesin. İlgisiz ikinci atıf eklemek başarı sayılmasın.

### 4 · Takipte işlem, koşul ve birim belleği

[Konu belleği](../../src/features/notebook-studio/memory.ts#L63) son konuyu yeni soruyla birleştiriyor. Sayısal sorularda yeniden kullanılabilen işlem kaydı gerekiyor.

- Önceki doğrulanmış işlemdeki nesne, adet, birim, tutar ve kaynak sürümünü kullanıcı ve deftere göre sınırla. Değişen değeri güncelleyip hesabı yeniden yap. Belirsiz değişiklikte kısa bir soru sor.
- Satır seçimi, süre farkı, düşük ve yüksek değer ile istisna koşullarını işle. Formülü ve ilgili satırları göster. Yeni konu veya kaynak değişimi eski durumu geçersiz kılsın.
- **Kabul** — 20 takip ve tablo görevinde en az 18 tam yanıt. Kullanıcı değişimi, izin iptali, kaynak değişimi ve konu sıfırlama testlerinde eski durumun kullanımı sıfır.

### 5 · Doğrulanmış tam yanıta kadar geçen süre

[Model ve yerel araç seçimi](../../src/server/ai/provider.ts#L242) yerel sonucu önce değerlendiriyor. Eksik bir cevap yerel başarı kabul edildiğinde sonraki arama hiç başlamayabiliyor.

- Yerel yanıtı ancak alt istekler karşılanırsa sonlandır. İkinci arama ve model kullanımını eksik bölüme ayır. Sonuç yetersizse doğrulanmış bölümü gösterip eksik kısmı işaretle.
- Arama, model, doğrulama ve önbellek sürelerini ayrı ölç. Veritabanına ham belge veya özel soru kaydetmeden ret sebebi ve çağrı sayısını topla. Arayüzde ilk kanıtı göster, uzun işlemi iptal etme olanağı ver.
- **Kabul** — Aynı bilgisayarda önceki 46 soruda 38 kaynak yanıtı ve 8 doğru çekimserlik korunsun. Sıcak koşuda p95 100 ms altında kalsın. Zor sorularda en az 30 yeni örnek üzerinde model hazırken p95 için 6 saniye hedefle. Soğuk başlangıcı ayrı raporla. Eksik yanıtı hız kazanımı sayma.

## 4. Sonraki karşılaştırma nasıl yapılmalı?

1. Mevcut 20 soru hata tekrar testi olarak sabitlensin. Düzeltme örneklerinden ayrı, görülmemiş derslerle yeni bir sınav hazırlansın. Cevap ve sayfa anahtarı iki değerlendirici tarafından önceden onaylansın.
2. Google’a gönderilmesine izin verilen aynı dosyalarla iki üründe de aynı dil, aynı kaynak seçimi ve yalnız kaynak modu kullanılsın. Takipler dışında konuşmalar sıfırlansın. Plan, sürüm, tarih ve ayarlar kaydedilsin.
3. İki ürünün yanıtları kimlikleri gizlenerek karıştırılsın. İki değerlendirici doğruluk, kapsam, kanıt, anlatım ve biçimi ayrı işaretlesin. Uyuşmazlıklar raporlansın. Her soru için en az üç turda ilk görünür ve son doğrulanmış yanıt süreleri ayrı ölçülsün.
4. Öğrenme etkisini ayrıca incelemek için aynı kavramdan 24 saat sonra yeni bir uygulama sorusu sorulsun. Bu deneyde öğrencilerin öğrenme kazanımı ölçülmedi.
