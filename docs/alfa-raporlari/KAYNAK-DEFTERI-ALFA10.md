# Kaynak Defteri · Alfa 10

## Kullanım

Defterdeki PDF’leri seçin. Studio’da istediğiniz aracı açın. **Kaynak kapsamı** bölümünde hangi belgelerin temsil edildiğini ve alıntı listesini görebilirsiniz. PDF bağlantısı özgün dosyayı ilgili sayfada açar. Tarayıcının PDF görüntüleyicisi sayfa bağlantılarını desteklemelidir. Kaynak seçimi sonradan değişirse kapsam mevcut seçimle karşılaştırılır.

**Test ayarları** bölümünden kolay, orta veya zor düzeyi ve hedef soru adedini seçip **Test** düğmesine basın. Kısa kaynakta yeterli doğrulanmış içerik yoksa hedefin altında soru üretilebilir. İşaretlemeden sonra doğru yanıtı, dayanağı ve diğer seçeneklerin gerekçelerini inceleyin. Sonuçtan yanlışlara dönün. İsterseniz çalışma setine aktarma bölümünde takip soruları ekleyip kalıcı çalışma ve sınav akışını başlatın. Hızlı alıştırmadaki seçimler pencere kapandığında sıfırlanır. Kalıcı setin sınav motoru kendi soru biçimlerini kullanır.

Daha önce eklenen PDF’leri yüklemeye gerek yok. Mevcut eski mesajlar ve taslaklar geriye dönük olarak değiştirilmez. Yeni üretim anahtarı kullanılır. Aynı metin sürümüyle oluşturulmuş Alfa 9 ses kaydı ve onay bekleyen eski setler için sürüm kontrolü korunur.

## Beş değişiklik

1. Birim, zaman, sorulan alan ve tanınan yer adları için Türkçe kanıt kontrolü, modelden önce çalışır. Uygun kanıt bulunmadığında kaynaksız yanıt üretimi önlenir. Genel metinlerdeki bütün belirsizlikleri çözen bir dilbilim çözümleyicisi değildir.
2. Birbiriyle karşılaştırılabilen farklı sayısal gözlemler alıntılarıyla gösterilir. Aynı konudaki açık taslak ve onun yerini alan karar ayırt edilebildiğinde yeni ve eski değerlerin farkı hesaplanır. Farklı birimler çevrilmez. Başka ifadelerle anlatılan örtük çelişkiler kaçabilir.
3. Yerel Studio araçları düz metin, şablonlu sunum ve deney amaçları için ortak içerik seçimini kullanır. Birden fazla kaynakta adaylar dengeli dağıtılır. Bölüm başlığı olmayan sayfalarda anahtar sözcükler yaklaşık başlık sağlar. Bunların dili ve grameri her zaman doğal değildir.
4. Özetlerde ve Studio’da kullanılan belge sayısını kontrol etmek mümkündür. Kaynak kimliği, sürüm, sayfa ve alıntı bilgileriyle dayanağa dönülür. Uygun bölüm bulunamazsa, sayfa tanınamazsa veya çıktı sınırı aşılırsa kapsam düşebilir. Geçmişte kanıtı saklanmamış ve dış sağlayıcının doğrulanamayan çıktılarına sahte sayfa atanmaz.
5. Yeni Studio sınavı yerel olarak kaynaklı adaylardan seçenek ve gerekçe üretir. Kolayda iki, ortada üç, zorda dört seçenek hedeflenir. İçerik elverdiğinde örnek, yorum ve boşluk soruları eklenir. Çalışma setine aktarım için temel kavramlar korunur. Bunlar öğretmen tarafından onaylanmış sınav soruları değildir.

## Eşleştirilmiş deney

Alfa 9 efda4c4 ve Alfa 10 için 8 bireysel defter, iki farklı yükleme sırasıyla üçlü ve altılı iki grup kullanıldı. Toplam 12 defterde dörder özet ve sekizer Studio çıktısı, sürüm başına 144 çıktı üretildi. Dosya içerikleri aynı, test dosya adları kısaltıldı. Yerel üretimi karşılaştırmak için bu koşuda dil modeli kapalıydı. Model etkin sohbet, eski kalite kontrolleri ve sesli özet ayrıca çalıştırıldı. Ölçüm için kişisel veritabanı kullanılmadı.

Altı YZP205 sunumu ile [Sakarya fizik laboratuvarı](https://fizik.sakarya.edu.tr/sites/fizik.sakarya.edu.tr/file/Fizik-1_foy_2018.pdf) ve [Hacettepe betimsel istatistik](https://yunus.hacettepe.edu.tr/~dcaktan/EBB278/SUNU/Betimsel_istatistik_1.pdf) belgeleri kullanıldı. PDF’ler ve kişisel raporlar sürüm kontrolünde tutulmaz.

| Belge | Sayfa | Rapor ve sunumda son atıf 9 → 10 | Kartlar 9 → 10 |
|---|---:|---:|---:|
| Operasyonel yapay zekâ |39|2 → 37|11 → 20|
| API geliştirme |42|15 → 35|21 → 21|
| Prompt tasarımı |46|14 → 39|16 → 16|
| Araç çağırma |47|19 → 41|21 → 21|
| RAG |49|19 → 42|26 → 26|
| Modern yapay zekâ |46|17 → 40|26 → 26|
| Fizik |46|4 → 44|14 → 25|
| İstatistik |29|1 → 26|12 → 27|

- Sekiz raporda ve sekiz slayt dizisinde ikinci yarıya atıf geldi. Tüm sayfalar veya her bölüm temsil edilmiş sayılmaz.
- Üçlü ve altılı deneylerde dört özet ve sekiz araç her iki yükleme sırasında bütün belgeleri atıflarda temsil etti. Bu kontrol bir belgenin ötekine göre ne kadar ağırlık kazandığını ölçmez.
- 120 orta düzey soru için yanıt konumu, benzersiz seçenekler, gerekçe adedi ve doğru seçeneğin kanıtı otomatik denetlendi. Aynı PDF’ler birden çok grupta yer aldığı için bunların hepsi bağımsız değildir.
- Önceki zorlu altı soru iki farklı yükleme sırasında 1/6’dan 6/6’ya yükseldi. Ek olarak beş alan ile altı konumdan türetilmiş 30 yanıtlanabilir, 30 eksik bilgi ve 20 çelişki senaryosu doğrudan kanıt denetimi katmanında sınandı. Bu örnekler insan değerlendirmesinin yerini tutmaz.
- Önceki akademik özet ve podcast metni ölçütleri her iki sürümde de 80/80. Sekiz MP3 baştan sona çözüldü. Doğallık yeniden puanlanmadı.
- İki bağımsız eğitmenin üç dersten 30 soruyu değerlendirmesi, görülmemiş belgelerde doğru çekimserlik ve gerçek öğrenme kazanımı ölçümü açık kalıyor. Bu nedenle genel ürün için 9,5/10 iddiası yapılmadı.

## Tekrar çalıştırma

Test klasöründeki PDF’lerin alfabetik sırası tablodaki sırayla aynı olmalıdır. İlk çalışma için Alfa 9 karşılaştırmasının JSON ölçümü gerekir. Rapor dosyalarında ders içeriği bulunduğundan özel bir çıktı klasörü kullanın. Model açık koşuda yerel Ollama, Piper ve FFmpeg hazır olmalıdır.

~~~sh
LORN_BENCHMARK_DIR=/tmp/dersler LORN_BENCHMARK_FILE=/tmp/sonra.json npm test -- tests/notebook-coverage.test.ts
npm test -- tests/notebook-reasoning.test.ts
python3 scripts/compare-alpha10.py /tmp/once.json /tmp/sonra.json /tmp/rapor
LORN_NOTEBOOK_AI=1 LORN_TEST_COURSES=/tmp/dersler LORN_COURSE_REPORT=/tmp/ses LORN_COURSE_AUDIO=1 npm test -- tests/notebook-diverse.test.ts
LORN_COURSE_PDF=/tmp/dersler/03_Hafta_Yapay_Zeka_APIleri_ile_Uygulama_Gelistirme.pptx.pdf npm run test:e2e -- tests/e2e/alpha10.spec.ts
~~~

## Çalıştırılan kontroller

Genel koşuda 132 test geçti, model gerektiren 3 test ayrı çalıştı. Model etkin Kaynak Defteri koşusunda 60 test geçti, yalnızca karşılaştırma deneyi atlandı. Karşılaştırma ayrı koşuda yapıldı. Aynı testler farklı koşularda yer aldığı için sayılar toplanmamalı.

Chromium’da mobil panele geçildiğinde açık sınavın gizlendiği görüldü. Pencere panel dışına taşındıktan sonra 18/18 tarayıcı testi geçti. Son sözcük seçimi düzenlemesinde boşluk doldurma için genel bağlaçlar yerine aynı derste tekrarlanan sözcüklere öncelik verildi. Karşılaştırma ve Studio entegrasyonu tekrar geçti. Bu sezgisel seçimin her zaman en öğretici sözcüğü bulacağı garanti edilemez.
