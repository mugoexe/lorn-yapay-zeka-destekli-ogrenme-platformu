# LORN V3 Alfa 5 · Kaynak Defteri

## Kullanım

- **Karşılaştır** düğmesiyle iki etkin kaynak seçin. Örneğin “ortalama sıcaklık” yazıp **Analiz et** düğmesine basın. Her iki alıntıda da aynı birim bir kez geçiyorsa ve ortak terim varsa ikinci değerden ilki çıkarılır. Dönem ve ölçüm yöntemini alıntılardan kontrol edin. Bu araç ilk 500 parçadaki sözcükleri tarar. Anlamsal çelişki tespiti yapmaz.
- **Takip sorusu** için “Nil Kütüphanesi nerede açıldı?” ardından “Peki hangi yıl açıldı?” yazın. Aynı kullanıcı, defter ve kaynak seçimi için 24 saat içinde son konuyu kullanır. Önceki yanıtlar kanıt sayılmaz. **Yeni konu** bir sonraki soruda bağlantıyı keser. Eski mesajları silmez. Son 80 mesaj gösterilir.
- **Tablo ve grafik** düğmesiyle kaynak ve sayfa seçin. İlk uygun başlıklı tablonun en fazla 101 veri satırı incelenir. İlk sütun etiket, kalan sayısal sütunlar ölçümdür. Markdown ve noktalı virgülle ayrılmış veriler desteklenir. PDF'de dolu ve benzer genişlikteki dikey sütunların aynı tabandan göreli yükseklikleri hesaplanır. Ölçek, eksen adı, çizgi ve pasta grafikler çıkarılmaz.
- **Studio → Sesli Özet → MP3 hazırla** ile iki Türkçe sentetik sesin konuştuğu dersi üretebilirsiniz. Dinleme ve indirme yerel çalışır. Kaynak seçimi değişirse yeniden üretin. Kaynakların izinlerini kaybetmek daha önce indirilmiş MP3'leri geri almaz.
- **Kişisel öğretmen** için numaralı alıntıyı açın. Otomatik düzey, deftere bağlı son 40 açık hata kaydındaki ilgili kart terimlerine bakar. Temel, sınav ve ileri düzeyleri elle de seçebilirsiniz. **Bana sor** ile boşluk doldurun. Yanlış yanıtta ipucu ve temel düzey, doğru yanıtta ileri düzey gelir. Bu seçim alıntı penceresi açıkken geçerlidir. Model ipucu ve örnek üretiminde kullanılabilir. Boşluk doldurma kontrolü yereldir.

## Doğrulama ve puanlama

Bu çalışma için beş alanı eşit ağırlıkla değerlendirdim. Her satırda dört ölçüt var. Bu puan ürünün tüm belgelerdeki doğruluğunu ölçmez.

| Alan | Ölçütler | Karşılanan |
| --- | --- | --- |
| Karşılaştırma | İki kaynaktan alıntı, ortak terim, 17 ve 22 derece arasındaki fark, seçimi kaldırılan kaynağı engelleme | 4/4 |
| Bağlam | Sayfa yenileme sonrasında takip, konu sıfırlama, kullanıcı ayrımı, 24 saat sınırı | 4/4 |
| Sayısal analiz | İşaretli ondalık, yüzde puan değişimi, PDF piksel yüksekliği, eksen ölçeğinden mutlak değer çıkarma | 3/4 |
| Ses | İki sesin dosyaya aktarılması, Chromium oynatma, MP3 indirme, başka kullanıcının kaydını engelleme | 4/4 |
| Öğretmen | İlgili hatayı seçme, elle düzey seçme, yanlış yanıta ipucu, doğru yanıtta düzey yükseltme | 4/4 |

Toplam 19/20, yani bu kullanım senaryolarında 9,5/10. Sesin doğallığı için dinleyici değerlendirmesi yapılmadı. Grafik deneyi bilinen yüksekliklerdeki üç sütunu %25, %50 ve %100 olarak ölçtü. Karmaşık sayfa düzenlerinde görsel öğeler sütun sanılabilir.

## Test kapsamı

100 standart test, standart çalıştırmada atlanan 3 yerel model testi ve 15 Chromium testi geçti. Model açıkken tekrar çalıştırılan ortak testler toplamda bir kez sayıldı. Önceki 30 soru korundu. Yeni senaryolar tests/notebook-alpha5.test.ts ve tests/e2e/alpha5.spec.ts dosyalarındadır. Tüm veri yazan deneyler geçici SQLite üzerinde yapıldı.

## Geçiş ve gizlilik

Alfa 5, NotebookMessage tablosuna kullanıcı, konu ve kaynak seçimi bilgilerini ekler. Eski sürümde yazarı bilinmeyen mesajları yalnız defter sahibi görür. Yeni sohbetler kullanıcıya özeldir. Paylaşım önizlemesi yalnız defter sahibinin kaydettiği yeni özetleri gösterir. Kullanıcı silindiğinde o kişiye bağlı sohbet satırları da silinir.

Kaynak kurulumunda Prisma istemcisini yeniden üretin ve V3 veritabanı yedeği aldıktan sonra prisma migrate deploy çalıştırın. Ses için eSpeak NG Türkçe sesi ve libmp3lame destekli FFmpeg, PDF için Poppler gerekir. Yerel model ve OCR kurulum ayrıntıları [Alfa 4 raporunda](KAYNAK-DEFTERI.md) yer alır.
