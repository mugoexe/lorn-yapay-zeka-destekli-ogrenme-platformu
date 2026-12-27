# Kaynak Defteri · Alfa 9

## Değişiklikler

- Akademik özet ve podcast, standart kavram şablonu bulunmayan kaynaklarda aynı parçadaki satırları birleştirir. Deney amaçlarına ve etiketli tanımlara öncelik verir. Yarım cümleleri, bazı çizelge kalıntılarını ve bozuk madde işaretlerini eler. Bilgi kartlarının ve sınav özetinin ayrıştırıcısı değişmedi.
- Kaynak bir kavramın tanımında, gerekçesinde veya örneğinde başka bir kavrama değindiğinde iki açıklamayı atıflarıyla birlikte verir. Düz metinde ortak sözcükler üzerinden karşılaştırma önerir. Soru ve sınırlılık notuyla bitirir. Bu yöntem alıntı seçimine dayanır. Bağımsız bilimsel doğrulama yapmaz.
- Podcast'te slayttaki sorular, deney amaçları, örnekler ve hatırlama alıştırmaları kullanılır. Piper tek sentetik Türkçe sesi iki farklı ritimde okur. FFmpeg Rubber Band filtresi varsa sorularda perde yüzde 7,5 artar. Filtre yoksa özgün ses sürer. Teknik kısaltmaların telaffuzu yalnızca seslendirmede değişir. Piper modelinin veri lisansında ticari kullanım kısıtı bulunduğundan bu deneme ticari dağıtım onayı sağlamaz.

Eski defteri yeniden yüklemek gerekmez. Akademik özet ve sesli özeti yeniden üretin. Önceki sohbet mesajları değişmez. Ses sürüm anahtarı yenilendi. Onay bekleyen kart taslaklarının anahtarı korundu.

## Çalışma örneklemi

Alfa 8 ve Alfa 9 aynı 344 PDF sayfasından elde edilen birebir aynı metin parçalarında karşılaştırıldı. Altı sunum aynı ders dizisinden. İki ek belge [Sakarya Üniversitesi Fizik I laboratuvar föyü](https://fizik.sakarya.edu.tr/sites/fizik.sakarya.edu.tr/file/Fizik-1_foy_2018.pdf) ve [Hacettepe Üniversitesi Betimsel İstatistik](https://yunus.hacettepe.edu.tr/~dcaktan/EBB278/SUNU/Betimsel_istatistik_1.pdf) notu. Belgeler ve kişisel çıktılar repoya dahil edilmedi.

| Ders | PDF sayfası | Alfa 8 | Alfa 9 |
|---|---:|---:|---:|
| Operasyonel yapay zekâ |39|3|10|
| API ile uygulama geliştirme |42|8|10|
| Prompt tasarımı |46|8|10|
| Araç ve fonksiyon çağrıları |47|8|10|
| RAG |49|8|10|
| Modern yapay zekâ |46|8|10|
| Fizik laboratuvarı |46|3|10|
| Betimsel istatistik |29|2|10|
| Geçen kontrol sayısı |344|48/80|80/80|

## Puanların anlamı

Her satırdaki puan, aşağıdaki on ikili kontrolden geçenlerin sayısıdır. Bu geliştirme sırasında tanımlanan ölçütler aynı örneklem üzerinde sınandı. Bağımsız değerlendirme veya kullanıcı memnuniyeti puanı değildir. İki ölçüt doğrudan yeni işlevlerin varlığını sınar.

1. Özet işaretleri ve atıf listesi eşleşiyor, sayfalar mevcut.
2. Özet en az on sayfaya atıf veriyor ve ilk ile son atıf arasındaki mesafe belge uzunluğunun en az yüzde 60’ı.
3. Özette dört hedef terim kökünden en az üçü var.
4. Soru içermeyen en az altı atıflı satır var. Her birinde üç harften uzun sözcüklerin en az yüzde 70’i belirtilen sayfalarda bulunuyor.
5. En az iki kanıt satırı birden fazla farklı atıf içeriyor.
6. Özet ve konuşmada belirlenen kodlama bozuklukları ve üstbilgi kalıntıları yok.
7. Podcast metninde dört hedef terim kökünden en az üçü var.
8. En az sekiz farklı öğrenci sorusu var, birebir tekrar yok ve roller sırayla konuşuyor.
9. Podcast en az on sayfaya değiniyor. Her anlatıcı yanıtı sayfa ve yüzde 70 sözcük örtüşmesi kontrolünü geçiyor.
10. Eleştirel okuma bölümü soru içeriyor.

Sözcük örtüşmesi olumsuzluk hatalarını veya yanlış bağlamı tamamen yakalayamaz. Şekil ve denklemlerin anlamsal çözümü, farklı üniversitelerdeki başarı, sesin doğallığı ve öğrenme kazanımı bu puana dahil değildir.

## Yeniden çalıştırma

Özel bir test klasörüne altı özgün sunumu, fizik.pdf ve istatistik.pdf dosyalarını koyun. Yalnızca yerel, erişimi kısıtlı rapor dizinleri kullanın. JSON dosyaları kaynak metinleri içerir. Alfa 8 ölçümünde aynı testin ilk veri toplama sürümü kullanıldı. Yeni davranışı doğrulayan beklentiler eski sürümde başarısız olabilir.

```sh
LORN_TEST_COURSES=/tmp/dersler LORN_COURSE_REPORT=/tmp/sonra LORN_COURSE_AUDIO=1 npm test -- tests/notebook-diverse.test.ts
python3 scripts/measure-notebooks.py /tmp/once /tmp/sonra
```

Ses ölçümü için yerel Piper ve FFmpeg gerekir. Standart testlerde belge dizini verilmezse gerçek PDF testi atlanır. Yapay örneklerle sayfa sınırı, kaynak ayrımı, satır birleştirme, deney amacı ve sayfa numarası kontrolleri sürer.

## Doğrulama

Genel testlerde 127 geçti, koşula bağlı 3 test atlandı. Yerel model açıkken ayrı Kaynak Defteri koşusunda 53 test geçti. Bu koşular kısmen örtüşür. Mevcut soru ve atıf ölçümlerinde 14/14 ve 10/10 elde edildi. Chromium üretim testlerinde 17/17 geçti. Derleme, TypeScript ve ESLint kontrolleri tamamlandı.

Sekiz MP3'ün tümü baştan sona FFmpeg ile çözüldü. Süreler 1 dakika 49 saniye ile 7 dakika 17 saniye arasında. API dersinin ilk 34 saniyesi için tek dinleyicinin ilk izlenimi Alfa 9 yönünde. Kaydın hem metni hem ses ayarı değiştiğinden bu izlenimden tek başına ses perdesinin etkisi çıkarılamaz.
