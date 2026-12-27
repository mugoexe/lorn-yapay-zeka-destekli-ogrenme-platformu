# LORN V3 · Kaynak Defteri Alfa 16

**Karar** — Günlük kaynak sorularında Alfa 16'yı kullanın. Denenen 46 soruda aynı bilgiyi ve sayfaları koruyarak model çağrılarını kaldırdı. Yorum ve sentez için Qwen açık kalabilir. Özellikle belgeler arası ilişkilerde kaynakları yan yana görmek yararlı olsa da bazı cevaplarda bağlantıyı okuyucunun kurması gerekiyor.

[Yanıtları yan yana incele](storage/alfa16/alfa15-alfa16.html) · [CSV](storage/alfa16/alfa15-alfa16.csv) · [Deney paketi](storage/alfa16/deney-alfa16.zip)

## Ölçüm

Alfa 15 ve 16 ayrı uygulama kopyalarında, aynı bilgisayarda, aynı içeriklerle çalıştırıldı. 8 gerçek ders PDF’si yazılım ortamları, API, Prompt, Tool Calling, RAG, ekosistem, fizik ve istatistiği kapsıyor. İlk 4 yapay belge arşiv, ulaşım, iklim ve yayın konularında. Ek 4 yapay belge ayrı kontrolde kullanıldı. Gerçek dosyaların SHA-256 değerleri pakette. Her senaryoda test kullanıcısı, yeni defter ve aynı kaynak sırası kullanıldı. Her soruda konuşma bağlamı sıfırlandı. Dosya yükleme, PDF ayrıştırma ve tarayıcı çizimi hariç tutuldu. Sunucuda sorunun alınmasından kaydedilen cevabın ve atıfların dönmesine kadar geçen süre ölçüldü.

Model açık ölçümlerde Ollama, Qwen 2.5 7B ve embeddinggemma kullanıldı. Çağrılar gerçek HTTP isteklerinden sayıldı. Bir vektör isteğinde birden çok metin olabilir. Modelin bellekte kalması, işletim sistemi ve eşzamanlı yük süreyi etkiler. Medyan sıralanmış değerlerin ortasındaki süre, p95 ise en az %95’inin tamamlandığı süre. 18 kayıtta p95 en uzun süreye eşit. Aşağıdaki kümeler kısmen örtüşüyor.

| Model açık | Alfa 15 toplam | Alfa 16 toplam | Medyan ms | p95 ms | Sohbet | Vektör |
|---|---:|---:|---:|---:|---:|---:|
| Ana 46 | 81,348 sn | 0,795 sn | 1.117 → 9 | 5.251 → 51 | 51 → 0 | 71 → 0 |
| İçindeki 8 gerçek ders | 24,848 sn | 0,367 sn | 2.780,5 → 41,5 | 6.267 → 75 | 9 → 0 | 33 → 0 |
| Ana set, ters yüklemeler ve önceki kontroller toplam 138 | 214,771 sn | 2,192 sn | 1.118 → 9 | 4.038 → 45 | 156 → 0 | 174 → 0 |
| Ayrı 18 özet, açıklama ve yorum | 51,962 sn | 7,549 sn | 1.470,5 → 31,5 | 9.116 → 1.883 | 20 → 6 | 26 → 15 |

46 ana sorunun 38’i dört yapay kaynaktan, 8’i gerçek derslerden. İki sürümde de bu 46 istekte yanıt önbelleği isabeti sıfırdı. Alfa 16 toplam süreleri tekrar koşularında 0,825 ve 0,840 saniye oldu. Model kapalıyken aynı sette 1,633 → 0,838 saniye, 18 ek istekte 0,717 → 0,533 saniye ölçüldü. Büyük kazancın kaynağı gereksiz model isteklerinin kaldırılması.

**Değişkenlik** — Tabloda ilk tam hibrit koşu yer alıyor. Çok belgeli ders adı düzeltmesinden sonra bütün 159 isteği iki ayarda da tekrar çalıştırdık. Normalleştirilmiş metin ve sayfa kümelerinde değişiklik yok. Model açık tekrarda 18 ek isteğin toplamı 26,525 saniyeye yükseldi. Medyan 32,5 ms, en uzun süre 9,054 saniye. Ayrıntılı özet ilk koşuda 520 ms, tekrarda 7.334 ms sürdü. İlk model çağrıları özellikle değişkendi. Tek makinedeki ölçümden genel hız garantisi çıkarılamaz. Üç bilerek tekrarlanan sorunun tamamı iki sürümde de önbellekten geldi. Bunlar 18 istekten hariç.

## Yanıt ve kanıt kalitesi

- **Ana set** — 38 yanıtın sayfaları iki sürümde de hedefle tam eşleşti. Kaynakta karşılığı bulunmayan 8 soruda ikisi de kanıtsız bilgi vermedi. 44 cevap birebir aynı. İki cevapta atıf numarası ve boşluklar yok sayıldığında içerik aynı. Sekiz hesap sorusunda sonuçlar korundu. Alfa 16’da 36 yerel araç yanıtı, 2 doğrudan alıntı ve 8 kanıt yetersizliği görüldü.
- **138 kontrol** — 117 atıflı ve 21 atıfsız yanıtın sayfa kümeleri iki sürümde de beklentiyle eşleşti. Öğrenci abonmanı sorusunda ham etiket bilet tarifesine işaret ediyordu. Önceki incelemedeki gibi beklenen “belirtilmiyor” esas alındı. Model açıkken 135 metin normalleştirme sonrası aynı. Diğer üçünde vurgu, fiil biçimi veya fotoğraf iznine ilişkin cümle değişti. Yazılı izin koşulu korundu. Model kapalıyken 138 metin eşleşti.
- **Ek dersler** — Model kapalı 68 kontrolün metni ve sayfası korundu. Önceki 64 ders sorusu da iki yükleme sırasını kapsayan ek kontrollerle birlikte karşılaştırıldı. İlk turda ders adı olan Prompt kavram olarak algılanınca iki sırada da yanlış sayfa seçildi. İki belge açıkça adlandırıldığında belgeye özgü çözüm korunuyor. Sonuçta 64 kaydın tamamı eşleşti. 12 belge bileşimindeki 15 özet ve Studio çıktısının tamamı (180 kayıt) önceki sonuçla aynı ve kayıtlı kontrolleri geçti.
- **18 ek istek** — Açık uçlu çıktılar tek bir sayısal puana indirgenmedi. Aşağıdaki inceleme, bilinen dersler üzerinde nitel karşılaştırmadır. Bağımsız öğretmen puanlaması yapılmadı. Toplam 386 satır, iki model ayarı, ters sıralar, ek belgeler ve tekrarları içeriyor.

| Örnek | Alfa 15 | Alfa 16 |
|---|---|---|
| API dersinde HTTP Header | 2.355 ms | 31 ms. Authorization ve Content-Type örnekleri korundu. |
| Kimlik doğrulama ve yetkilendirme | s. 20, bilginin nasıl iletildiği | s. 18–19, kimliğin doğrulanması ve izin verilen işlemler ayrı gösterildi. |
| Yetkilendirme neden önemli? | s. 18, kimlik doğrulama | s. 19, her doğrulanmış kullanıcının her işlemi yapamaması |
| Chunk Overlap | s. 18, JSON parçası | s. 13, anlam kaybını azaltma ve dizin boyutunun büyümesi |
| İki belgede API tanımı | Harici servis örneği | İki kullanım örneği var. Genel tanım doğrulanamadığı belirtiliyor. Bu hâlâ kısmi bir cevap. |
| Tool Calling ve API ilişkisi | Bir istekte ders hedefi, diğerinde yetersiz kanıt | İki kaynaktan araç seçimi ve API kullanımı gösteriliyor. Aradaki ilişkinin açıklaması geliştirilebilir. |
| Bağlantılı ders özeti | 53 ms | 578 ms. İki derse dayalı üç aşamalı çalışma sırası eklendi. Tekrarda 2.436 ms. |

## Uygulamadaki değişiklikler

1. Önce yerel arama, hesap, tablolardan veri çıkarma ve kanıt kontrolü yapılıyor. Belirsiz ve bileşik sorularda gerektiğinde model planlayıcı kullanılıyor.
2. Yerel aday sınırına ulaşıldığında ve ek kanıt gerekiyorsa bir kez anlamsal arama yapılabiliyor. Yetki ve kaynak sürümü tekrar denetleniyor.
3. Türkçe alt başlıklar özgün kavram başlıklarıyla eşleştiriliyor. Tanım eksikse kullanım örnekleri ayrıca etiketleniyor.
4. İki kavramlı karşılaştırmalarda uygun yapı varsa model her kavram için bir kaynak cümlesi seçiyor. Sunucu geçerli indeksleri denetleyip cümle ve atıfları birleştiriyor. Ayrıntılar saklanıyor. Bağlantılı çalışma planında en az iki kaynak aranıyor. Geçersiz taslakta yerel dayanak korunuyor.
5. Yeni yanıtlarda açılır işlem ayrıntısı, izlenen yolu ve dil modeli çağrı sayısını gösteriyor. Bilgi oturumluk. Yeniden yüklemede geçmiş mesajlardan geri getirilmiyor. Yerel cevaplar günlük model kotasını tüketmiyor. İstek sınırı korunuyor. Model kullanımı soru başına kaydediliyor.

Model eğitimi yapılmadı. Yerel Qwen bağlantısı ile modelsiz çalışma sınandı. Harici sağlayıcılar ve eşzamanlı çok kullanıcı yükü ölçülmedi. Çıktıların tutarlı olması her yeni belgede doğruluk garantisi vermez.

## Doğrulama

V3 derlemesi, lint ve TypeScript kontrolü geçti. Model kapalı 232 test geçti. Bu ayarda atlanan üç model testi ayrı açık koşuda çalıştırıldı ve beş testin tamamı geçti. Doğrudan yanıt ve atıf kontrolü 14/14, bağımsız metin kontrolü 10/10. Chromium’da Alfa 10–16 akışları ve raporun mobil görünümü, araması, filtreleri ve tüm kayıtları doğrulandı.
