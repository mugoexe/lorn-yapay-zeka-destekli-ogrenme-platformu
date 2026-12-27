# LORN V3 · Kaynak Defteri Alfa 12

[Karşılaştırma raporu](storage/alfa12/karsilastirma.html) · [Sınav tablosu](storage/alfa12/sinav.csv) · [Sohbet yanıtları](storage/alfa12/sohbet.csv) · [Deney arşivi](storage/alfa12/deney.zip)

## Kullanım

1. Kaynak defterinde bir PDF seç. Bölünen satırlar aynı metin parçası içinde birleştirilir. Sayı sorularında örnek numarası ile yanıt değeri ayrılır. Aynı sayfada yan yana gelen kavramların etiketli tanımları karşılaştırılabilir.
2. Soru gönder. Bildirim, ders şablonu, alıntı, doğrudan model, eksik kanıt, model kesintisi ve doğrulanamayan yanıt durumlarını ayırır. Modelin atıfları, sayıları ve yanıtın temel içeriği denetlenir. Doğrulanamayan bir üretimde eldeki kaynak alıntısı kullanılır. Kanıtı eksik sorularda varsa ilgisiz bir satır göstermek yerine eksik bilgi bildirilir.
3. Studio içinde yeni sınav üret. Karşılaştırma ve hata bulma soruları iki kavramı adlandırır. Yanlış tanım doğrudan soruya kopyalanmaz. Geri bildirim ve kanıt yanıt sonrasında gösterilir. Yeni testlerin üretim anahtarı v3.8 oldu. Aynı kaynak sürümleriyle v3.6 ve v3.7 kayıtlarına erişim korundu. Önceki mesajlar ve sınavlar otomatik değişmez.
4. İki veya daha çok ders seçip **Bağlantılı ders** özetini çalıştır. Ortak kavramların tanımlarını dosya ve sayfa bilgisiyle karşılaştır. Belge içi bağlantılar ayrıca işaretlenir. Ortak sözcük tek başına kavramsal ilişki kanıtı değildir.

## Deney

Alfa 11’in yerel deney arşivindeki kaynak kodu ve PDF özetleri doğrulandı. Alfa 12’de aynı 8 PDF, 344 sayfa, 12 yükleme düzeni ve sürüm başına 180 çıktı değerlendirildi. Toplam 36 sınav ve 12 bağlantılı ders değişti. Dört ortak özet biçimi ve yedi diğer Studio türü için 132 sonuç aynı kaldı.

| Ölçüm | Alfa 11 | Alfa 12 |
|---|---:|---:|
| Soru metninde bire bir geçen uzun yanlış şık | 202/360 | 0/360 |
| Tüm hedef sayfalar, model kapalı | 14/16 | 16/16 |
| Tüm hedef sayfalar, model açık ilk koşu | 15/16 | 16/16 |
| Eksik kanıtı açıkça bildirme | 0/8 | 8/8 |
| Önceden kesilen veya eksik kalan altı yanıtta beklenen ifadeler | 0/6 | 6/6 |
| Doğrudan model yanıtı, ilk açık koşu | 1/24 | 3/24 |

En düşük, en yüksek ve ranj değerleri istatistik PDF’sinin 18. sayfasındaki ilk örnekte 5, 9 ve 4 olarak birlikte döndü. Fizikte 11. sayfada sert ve düz cam levha ifadesi geldi. RAG karşılaştırmasında 11 ve 25. sayfalar birlikte bulundu. Altı dersin iki farklı sıralamasında JSON, Context Window, Idempotency ve Grounding iki farklı kaynaktan gösterildi. API, fizik ve istatistik birlikte seçilince doğrudan bağlantı bulunamadığı belirtildi.

### Sınırlar

Bu sonuçlar bilinen sekiz PDF üzerindeki gerileme kontrolleridir. Yanıtsız soru sekiz kaynakta tekrarlanan tek sorudur. Sınav taraması 10 karakterden uzun bir yanlış seçeneğin metnini büyük-küçük harf ayrımı yapmadan arar. Anlamca benzer seçenekler ve kısa ipuçları için eğitmen incelemesi gerekir. Hedef sayfa ve anahtar ifade isabeti tam doğruluk puanı değildir. Farklı kaynaklar arasındaki eşleşme sözcük ve başlık işaretlerine dayanır. Bölünmüş tablolar ile birden fazla sayfaya yayılan işlemlerde özgün belge kontrol edilmelidir. Podcast ve video için yalnız metin karşılaştırıldı.

### Yazılım kontrolleri

Çevrimdışı koşuda 154 test geçti. Üç koşullu test, yerel model açıkken ayrıca geçti. İki bağımsız Türkçe soru grubunda 14/14 ve 10/10 beklenti karşılandı. Üretim derlemesi, TypeScript, ESLint ve üç Chromium senaryosu geçti. Her PDF için yedinci soruya dönüş, not, tekrar kartı ve arşiv denendi. Test kullanıcısı kayıtları geçici veritabanlarında oluşturuldu.

## Tekrar çalıştırma

Veritabanı geçişi gerekmez. Test komutları geçici SQLite veritabanı kullanır. Deney arşivinde iki sürümün ölçüm betikleri ve ham çıktıları bulunur. Yerel PDF’ler arşive eklenmedi.

~~~sh
LORN_NOTEBOOK_AI=0 npm test -- --maxWorkers=2 --minWorkers=1 --testTimeout=30000
LORN_NOTEBOOK_AI=1 npm test -- tests/notebook-benchmark.test.ts tests/notebook-evaluation.test.ts tests/notebook-probe.test.ts --maxWorkers=1 --minWorkers=1
npm run typecheck
npm run lint
npm run build
LORN_COURSE_PDF="/dersler/03_Hafta_Yapay_Zeka_APIleri_ile_Uygulama_Gelistirme.pptx.pdf" LORN_STATS_PDF="/dersler/Betimsel_istatistik_1.pdf" LORN_NOTEBOOK_AI=0 npm run test:e2e -- tests/e2e/alpha10.spec.ts tests/e2e/alpha11.spec.ts tests/e2e/alpha12.spec.ts
~~~
