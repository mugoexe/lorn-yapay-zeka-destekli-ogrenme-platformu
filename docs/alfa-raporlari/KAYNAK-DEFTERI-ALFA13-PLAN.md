# LORN V3 · Kaynak Defteri Alfa 12 ve NotebookLM

**Alfa 13 için karar önerisi** — Önce çok parçalı sorularda eksik yanıtları azaltalım. Bir öğrencinin iki ders arasında bağ kurabilmesi, sonucu kontrol edebilmesi ve ardından aynı beceriyi sınayabilmesi en önemli ürün hedefi.

[64 yanıtı incele](storage/alfa13/karsilastirma.html#deney) · [CSV indir](storage/alfa13/sonuclar.csv) · [Deney dosyaları](storage/alfa13/deney.zip) · [Alfa 12 raporu](KAYNAK-DEFTERI-ALFA12.md)

Google, NotebookLM’i [Gemini Notebook adıyla sürdürüyor](https://workspaceupdates.googleblog.com/2026/07/notebooklm-now-gemini-notebook.html). Burada Google sütunu yayımlanan ürün belgelerine, LORN sütunu V3 koduna, önceki Alfa 12 testlerine ve aşağıdaki yeni deneye dayanıyor. Google’a ders dosyası yüklenmedi. Bu yüzden Google için doğruluk puanı vermiyorum. Plan, hesap, dil ve cihaz bazı Google özelliklerini etkileyebilir.

## 1. Yeni deney ne gösteriyor?

| Ölçüt | Model kapalı | Yerel model açık |
|---|---|---|
| Cevaplanabilir tek PDF sorularında beklenen sayfaların tamamı | 9/16 | 9/16 |
| Tam / kısmi / yetersiz yanıt | 5 / 4 / 7 | 5 / 4 / 7 |
| Sayfa isabeti olanlarda tam yanıt | 5/9 | 5/9 |
| Cevap belgede olduğu halde kanıt yok bildirimi | 3/16 | 3/16 |
| Kaynak dışı soruda doğru çekimserlik | 6/8 | 6/8 |
| İki belgeyi birlikte gerektiren soruda iki dayanağı da gösterme | 0/4 | 0/4 |
| Aynı dört soru, ters yükleme sırası | 0/4 | 0/4 |
| İlk 24 soru için ortanca servis süresi | 15,5 ms | 2.040,5 ms |

Sekiz PDF, 344 sayfa. İlk turda belge başına iki cevaplanabilir ve bir kaynaksız soru var. Ek turda altı yapay zekâ dersi birlikte seçildi. Dört soru, iki yükleme sırası ve iki model ayarı kullanıldı. Toplam **28 farklı soru ve 64 yanıt** var. Tekrarları yeni soru saymadım. Her soru geçmiş bağlamı sıfırlayarak, dosyaları yerel olarak işleyen izole V3 kopyasında geçici SQLite ile çalıştı. Süreler yükleme ve tarayıcı hariç tek makine ölçümüdür.

Beklenen unsurları ve sayfaları çalıştırmadan önce belirledim. Tam yanıt tüm unsurları kapsıyor. Kısmi yanıt en az bir esas unsuru karşılıyor. Yetersiz yanıtta gerekli bilgi yok. Kaynaksız soruda açık eksik kanıt bildirimi aradım. Sayfa ölçütü ek atıfları cezalandırmıyor. İçerik değerlendirmesi tek değerlendiricili manuel incelemedir. Test betikleri satır sayısını doğrular. Yeni sorular zor durumları aramak için seçildi, sonuçlar genel kullanıcı doğruluğu tahmini değildir.

**Önceki 16/16 ile fark** — Önceki soruların hedef sayfaları bulunmuştu. O sette aynı kaynaksız soru sekiz belgede tekrarlanmıştı. Bu turda soru metinleri, istenen ayrıntılar ve sekiz kaynaksız soru değişti. Sürüm aynı olduğu için iki tablo arasındaki farktan bir gerileme yüzdesi çıkaramayız.

**Yerel modelin katkısı** — Tek PDF turunda altı ders yanıtı ve dokuz eksik kanıt kararı doğrudan çıktı. Kalan dokuz üretimden sekizi doğrulama aşamasını geçemedi, biri geçerli biçimde işlenemedi. Dokuzunda da alıntıya dönüldü. Atıf numaralarını çıkarınca 24 yanıtın metni iki ayarda aynıydı. Bu dokuz isteğin servis süresi toplam 68,91 saniyeydi. Ham model çıktıları puanlanmadı. Ölçüm, kullanıcının gördüğü faydayı ve beklemeyi gösteriyor.

## 2. Öğrencinin karşısına çıkan farklar

| Örnek | Alfa 12’nin yanıtı | Belgede beklenen |
|---|---|---|
| 3. hafta API, s. 26 | 401’i açıkladı, iki kod için ortak kontrol önerdi. | 401’de kimlik bilgisi eksik veya geçersiz olabilir. 403’te kimlik bilinse bile işlem izni yoktur. |
| 3. hafta API, s. 22 | s. 23’ten ortam değişkeni kodu verdi. | Sızan anahtarı iptal et ve yenisini oluştur. |
| Maliyet, s. 18 | Doğru sayfadan maliyet oluştuğunu aktardı. | Önbellek, küçük model, istek sınırlama ve uygun mimari. |
| RAG, s. 33 ve 38 | İki kavramı ayrı dayanaklarla açıkladı. | Citation yanıtın kaynağını gösterir. Data Freshness kaynağın ne kadar güncel olduğunu anlatır. |
| Fizik, s. 11 | Üç ayarlanabilir ayağı buldu. | Zamanlamayı sağlayan ark üretecini de söylemeli. |
| İstatistik, s. 18 ve 26 | İlk ranjı verdi. Ayrı Z sorusunda kanıt bulamadı. | Ranjlar 9−5 = 4 ve 10−4 = 6. İkincisi 2 puan büyük. Z değerleri (90−70)/20 = +1 ve (50−70)/20 = −1. |
| Kaynak dışı iki soru | Telefon sorusuna Prompt tanımı, soyadı sorusuna öğrenci sayısı geldi. | Telefon veya soyadı uydurmadı. İstenen bilginin bulunmadığını açıkça bildirmeliydi. |

**Çok kaynaklı sohbet** — İki yükleme sırasında da Idempotency ve API key soruları yanıtsız kaldı. Grounding için yalnız Prompt dersinin 35. sayfası geldi. Context Window için Ekosistem dersinin kapağındaki terimler döndü. Önceki Bağlantılı ders özeti ortak kavramları gösterebilmişti. Sohbette aynı ilişkileri soruya göre kurmak ayrı bir yetenek.

## 3. Ürün karşılaştırması

| Alan | LORN V3 Alfa 12 | Google’ın belgelediği özellik | Ürün kararı |
|---|---|---|---|
| Kaynak ekleme | PDF, TXT, Markdown, yapıştırma, web ve YouTube. Arayüzde 20 MB sınırı, Türkçe ve İngilizce OCR. | [Kaynaklar](https://support.google.com/gemininotebook/answer/16215270?hl=en) ayrıca DOCX, PPTX, CSV, görsel, ses ve Drive içeriklerini destekliyor. | Ders slaytını PDF’ye dönüştürme ihtiyacını azaltmak için önce PPTX ve CSV. |
| Araştırma ve güncellik | Sürüm değişince eski çalışmayı ayırır. | [Kaynak keşfi](https://support.google.com/gemininotebook/answer/16215270?hl=en) ile web araştırması, uyumlu Drive içeriklerinde eşitleme. [Planlara göre](https://support.google.com/gemininotebook/answer/16213268?hl=en) 50–600 normal kaynak. | Kaynak değişince hangi cevapların etkilendiğini göster. Kapasite için ayrı yük testi gerekli. |
| Soru ve kanıt | Türkçe arama, ders şablonu, alıntı ve model doğrulaması. Bazı sorularda konu eşleşmesi yeterli sayılıyor. | [Sohbet](https://support.google.com/gemininotebook/answer/16179559?hl=en) seçili kaynaklara dayanıyor, atıftan özgün bağlama gidilebiliyor. | Sorulan bilginin kanıtta karşılığını zorunlu kıl. |
| Birden fazla ders | Bağlantılı özet ortak kavramları getiriyor. Yeni dört sohbet sorusunda iki dayanak birlikte gelmedi. | [Karmaşık soruları](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) hedefli aramalara ayırıp sonuçları değerlendiriyor ve birleştiriyor. | Belge başına arama yap. Ortak, farklı ve belirsiz kısımları göster. |
| Matematik ve tablo | Bazı tek örnekli sayısal soruları çözüyor. İki satır ve işaretli sonuçlar eksik kalabiliyor. | [Hesaplama](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) için kod çalıştırma ve biçimlendirilmiş tablolar. | Satır, sütun, birim ve formülü sakla. Önce sınırlı, denetlenebilir işlemler. |
| Alıntı deneyimi | Alıntı ve PDF sayfasına bağlantı var. İlgili hücre veya cümleye odaklanmak zor. | [Metin ve görsel dayanaklar](https://support.google.com/gemininotebook/answer/16179559?hl=en) kaynak içinde incelenebiliyor. | Yanıtın her parçasından vurgulu kanıta tek tıkla geçiş. |
| Çalışma biçimi | Seçili parçayı düzeye göre işleme ve yanlışlara göre kişiselleştirme var. | [Öğrenme özeti](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) açıklama, slayt, test ve kartları bir akışta sunuyor. | Yanlış cevaptan aynı konunun kısa dersine ve yeni soruya geçiş. |
| Sınav ve tekrar | Soru sayısı, güçlük, denemeye dönüş, yanlışlar ve aralıklı tekrar var. Studio şemasında tek doğru seçenek indeksi kullanılıyor. | [Çalışma araçları](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) kısa cevap, çoklu seçim ve boşluk doldurma sunuyor. [Kart ve test ayarları](https://support.google.com/gemininotebook/answer/16958963?hl=en) odak ve hedef kitleyi kapsıyor. | Tek doğru seçenek dışına çık. Türkçe eşdeğer yanıtları ve kısmi başarıyı ölç. |
| Notlar ve paylaşım | Kişisel notlar, kullanıcı yetkileri ve sınıf bağlamı var. | [Notlar](https://support.google.com/gemininotebook/answer/16262519?hl=en) kaynak seçilebiliyor. [Defter paylaşımı](https://support.google.com/gemininotebook/answer/16206563?hl=en) okuyucu ve düzenleyici rollerini içeriyor. | Öğrenci notunu kaynak yapma isteğe bağlı olmalı. Sınıfa açma ayrı izin gerektirmeli. |
| Rapor ve sunum | Zihin haritası, infografik, rapor ve sunum var. Rapor Markdown olarak indirilebiliyor. | [Rapor ve tablolar](https://support.google.com/gemininotebook/answer/16206563?hl=en) Docs ve Sheets’e aktarılabiliyor. [Sunumlar](https://support.google.com/gemininotebook/answer/16757456?hl=en) özelleştirilebiliyor. | Önce sayfa dayanaklarını koruyan tablo ve sunum çıktıları. |
| Ses ve video | Türkçe yerel seslendirme, MP3 ve sahne oynatıcısı var. | [Ses](https://support.google.com/gemininotebook/answer/16212820?hl=en) ve [video](https://support.google.com/gemininotebook/answer/16454555?hl=en) için farklı üretim ayarları sunuluyor. | Mevcut Türkçe sesi koru. Bu turda dinleme veya görsel kalite kıyası yapılmadı. |
| Bekleme ve sürdürme | Yerel yolda hızlı yanıt, model yolunda sonuç değişmeden ek bekleme görüldü. | [Arka plan işleme](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) bağlantı kesilse de yanıtı tamamlayabiliyor. | Gereksiz model denemelerini azalt, uzun işleri sürdür ve gecikmeyi izle. |

## 4. Alfa 13 için ilk beş geliştirme

Aşağıdakiler önerilen kabul koşullarıdır. Alfa 13 henüz uygulanmadı. İlk üç iş cevap kalitesini, son ikisi öğrencinin bu cevabı doğrulayıp öğrenmesini hedefliyor.

### 1 · Sorunun ne istediğini ve yanıtın yeterliliğini kontrol et

Önce öğrenci tanım mı, kişi mi, tarih mi, neden mi, işlem mi soruyor belirle. Birden fazla istek varsa her biri için gerekli kanıtı listele. Ders şablonunu ve son alıntıyı aynı kontrolden geçir. İstenen bilgi yoksa açıkça söyle. Bir kısmı varsa eksik kısmı ayrıca belirt. Kanıt bulunamadığında tek seferlik farklı arama dene.

**Kod** — src/server/ai/course.ts içinde teach başlık ve “nedir” eşleşmesiyle erken dönebiliyor. src/server/ai/provider.ts içinde ders veya eksik kanıt kararı model çağrısından önce veriliyor. src/server/ai/evidence.ts ve son alıntı seçimi birlikte ele alınmalı.

**Kabul** — Kaynak dışı sekiz soruda 8/8 açık bildirim. Kaynakta cevabı olan 16 soruda en fazla bir gereksiz ret. Telefon ve soyadı içeren destekli örneklerle de dene. Sadece sözcük engellemeye dayanma.

### 2 · Bir soruyu alt sorulara ayır ve dersler arasında birleştir

401 ile 403 için iki ayrı açıklama iste. “Dört yöntem” için dört farklı unsur topla. İki dersin adı geçtiğinde her ders için ayrı arama yap. Gerekirse komşu metinleri ekle. Son aşamada ortak görüşleri, farkları ve belirsizlikleri dosya isimleriyle göster.

**Kod** — course.ts ilk üç basamaklı durum kodunu alıp dönebiliyor. provider.ts model adaylarını en iyi metinle daraltıyor. src/server/documents/retriever.ts ile src/server/ai/summary-style.ts içindeki ilişkilerden yararlan. Aynı terimin geçmesini eşdeğer anlam sayma.

**Kabul** — 401/403, dört maliyet yöntemi ve iki fizik parçası eksiksiz gelmeli. Dört çok belgeli sorunun dördünde de iki doğru belge, uygun sayfalar ve doğru ilişki her iki yükleme sırasında korunmalı. Seçimden çıkarılan kaynaktan bilgi gelmemeli.

### 3 · Tablo, birim ve işlemi birlikte doğrula

Tablo satırını, başlığını, birimini ve sayfasını birlikte sakla. İşaretleri, Türkçe ondalık virgülü ve farklı gösterimleri normalize et. Ranj, fark, ortalama ve Z gibi işlemleri yalnızca doğrulanmış girdilerle hesapla. Belgede yazanla hesaplanan değeri ayır. Veri eksikse hangi girdinin eksik olduğunu söyle.

**Kod** — src/server/documents altında PDF çıkarımı, src/features/notebook-studio/analysis.ts ve src/server/ai/evidence.ts arasında satır ve işlem bilgisini koru. Birden çok örnek aynı sayfadaysa farklı örneklerin sayılarını karıştırma.

**Kabul** — Ranj 4 ve 6, fark 2, Z puanları +1 ve −1, gecikme 2 saniye ve kapasite saniyede 50 istek. Yeni 20 örneğin en az 18’inde doğru değer, sıra, birim ve dayanak. Sıfır standart sapmada sonuç uydurulmamalı.

### 4 · Cümleden veya hücreden özgün kanıta geçiş sağla

Yanıtın her unsuru için kaynak sürümü, sayfa, alıntı ve varsa konum sakla. Alıntıya dokununca ilgili satırı veya hücreyi vurgula. Konum güvenilir değilse metni ve sayfayı aç. Değişen kaynakta eski vurguyu yeni sayfaya taşımadan sürüm farkını göster.

**Kod** — src/server/ai/provider.ts içindeki CitationItem, src/features/notebook-studio/evidence.tsx ve service.ts. Kaynak görünürlüğü ve sürüm kontrolleri devam etmeli.

**Kabul** — Elle işaretlenmiş 30 kanıtta en az 28 doğru konum. 30/30 doğru belge ve sayfa. Silinmiş, erişimi kaldırılmış veya sürümü değişmiş kaynağa yanlış yönlendirme sıfır. Masaüstü ve telefonda dene.

### 5 · Yanıttan kişisel çalışma oturumuna geç

Doğrulanmış yanıttan kısa anlatım, örnek, iki alıştırma ve tekrar kartı üret. Kısa cevap, çoklu seçim ve gerçek boşluk doldurma ekle. Örneğin 401/403’ü karıştıran öğrenciye iki farklı senaryo sor. Yanlışta ilgili satıra götür, sonra yeni senaryoyla tekrar ölç. Doğrulanamayan içerikten otomatik kart üretme.

**Kod** — src/server/ai/assessment.ts, src/server/ai/schemas/studio.ts ve src/features/notebook-studio altında lesson.ts, tutor.tsx, attempt.ts. Eski sınavlar ve tekrar geçmişi okunabilmeli.

**Kabul** — Üç türden onar soru. Eğitmen incelemesinde en az 27/30 açık ve doğru cevap anahtarı. Otuzunda da kaynak dayanağı. Yeniden açma, kaldığı yerden sürdürme ve çift gönderimde tek tekrar kaydı doğrulanmalı.

## 5. Sürüm çıkış kararı nasıl verilmeli?

1. Önce önceki Alfa 12 testlerini koru. Yeni 16 sorunun en az 14’ünde tam yanıt ve sekiz kaynaksız soruda doğru bildirim ara. Eski ve yeni setleri ayrı raporla.
2. Kod geliştirmede kullanılmayan en az dört dersten 40 yeni cevaplanabilir, 12 kaynaksız ve 8 çok kaynaklı soru ayır. Beklenen unsurları ve sayfaları baştan belirle. İki değerlendirici ürün adını görmeden bağımsız karar versin. Yeni sette sırasıyla en az 36, 11 ve 7 başarıyı hedefle.
3. Yerel model açık ve kapalı üçer koşu yap. Ortanca süreyi, en yavaş yüzde beşin başladığı süreyi, alıntıya dönüş oranını ve modelin gerçekten iyileştirdiği yanıtları raporla. Doğrulamayı gevşeterek model kabul oranını artırma.
4. İzinli veya açık ders belgeleriyle Google tarafında da aynı koşulları kullan. Aynı kaynak seçimi, aynı Türkçe soru, temiz sohbet ve aynı değerlendirme anahtarı gerekli. Doğruluk, tamlık, dayanak ve süreyi ayrı tut. Bu adım henüz yapılmadı.

**Sonraki sıra** — PPTX ve CSV içe aktarma, kaynak güncelleme, notu kaynak yapma, ortak düzenleme, dışa aktarma ve zengin medya. Ders anlatımında güvenilirliği ölçmeden bunlara öncelik vermek mevcut eksik cevapların daha çok çıktıya taşınması riskini artırır.
