# LORN V3 · Kaynak Defteri Alfa 17

[Yanıtları yan yana incele](storage/alfa17/alfa16-alfa17.html) · [400 satırı CSV olarak aç](storage/alfa17/alfa16-alfa17.csv) · [Ölçüm ve test dosyaları](storage/alfa17/deney-alfa17.zip) · [Tarayıcı görüntüsü](storage/alfa17/alpha17.png) · [Önceki plan](KAYNAK-DEFTERI-ALFA17-PLAN.md)

**En büyük değişim çok parçalı isteklerde görüldü.** Önceki incelemede kullanılan 20 isteğin 7’si tam karşılanmıştı. Alfa 17 aynı ölçütlerle 20 isteği de karşıladı. Sıralı deneyde bu grubun toplam bekleme süresi %93 azaldı. Önceden bilinen bu sorular dört kontrol ve 16 zor örnek içeriyor. Sonuç, tüm dersler için bir doğruluk tahmini vermiyor.

## Uygulanan beş değişiklik

1. **Konu ve biçime göre özet.** İstenen konu, hariç tutulanlar ve uzunluk sayfa seçimini ve metni etkiliyor. Kullanıcı, model, kaynak sürümü ve biçim yanında konu da önbelleği ayırıyor. Araç çubuğu ve sohbetten istenen genel özet aynı kaydı kullanabiliyor. [Özet seçimi](../../src/server/ai/brief.ts) · [Önbellek](../../src/server/ai/provider.ts)
2. **Eksik yanıt denetimi.** Kaynak, satır, işlem ve biçim koşulları denetleniyor. Eksik yanıtta yeniden arama veya model desteği devreye girebiliyor. Doğrulanamayan bilgi belirtiliyor. Kod karşılaştırmalarında tablo ve tıklanabilir atıflar var. [Denetimler](../../src/server/ai/coverage-check.ts) · [Tablo gösterimi](../../src/features/notebook-studio/citation-text.tsx)
3. **İki belgeden ortak sonuç.** Arama, belgelerin ayrı katkılarını bulmaya çalışıyor. İki örneğin ortak ilkesi veya bir tanımın diğeriyle ilişkisi gösteriliyor. Uygulamanın yaptığı çıkarım işaretleniyor. [Arama](../../src/server/documents/retriever.ts) · [İlişkiler](../../src/server/ai/relations.ts)
4. **Takip sorularında hesap.** Önceki doğrulanmış adet ve birimler korunuyor. Birim fiyatlar seçili kaynaklardan tekrar okunuyor. Kaynak sürümü, kullanıcı, defter ve konu sınırları denetleniyor. Belirsiz adet, bilinmeyen tarife ve uyumsuz birimler için hesap yapılmıyor. [İşlem](../../src/server/ai/follow-calculation.ts) · [Bellek](../../src/features/notebook-studio/memory.ts)
5. **Beklerken kanıt ve durdurma.** Uzun işlemlerde uygun bir aday bulunursa önizleme gösteriliyor. Durdur düğmesi isteği iptal ediyor. İşlem ayrıntılarında aşama süreleri incelenebiliyor. [İstek akışı](../../src/app/api/notebooks/ask/route.ts) · [Arayüz](../../src/features/notebook-studio/notebook-workspace.tsx)

Bu sürüm yerel kurallar, belge araması ve gerektiğinde Ollama üzerinden Qwen 2.5 7B kullanıyor. Model ağırlıkları eğitilmedi. Veritabanı şeması değişmedi.

## Aynı makinede sıralı ölçüm

Derleme ve tarayıcı testleri bittikten sonra önce Alfa 16, ardından Alfa 17 çalıştırıldı. Model desteği açıktı. Süre, belgeler yüklendikten sonra soru servisinin çağrılmasından yanıt dönene kadardır. PDF yükleme, tarayıcıda çizim ve ilk görünür metin süresi kapsam dışı. Her soru için milisaniyeye yuvarlanan değerler toplandı. p95, küçükten büyüğe sıralanan sürelerde yüzde 95’inci konumun yukarı yuvarlanmasıyla hesaplandı.

| Ölçüm | Alfa 16 | Alfa 17 |
|---|---:|---:|
| 20 istek toplam | 42,988 sn | 3,025 sn |
| Ortanca | 53 ms | 34,5 ms |
| p95 | 11.685 ms | 65 ms |
| En yavaş istek | 13.548 ms | 2.347 ms |
| Sohbet / vektör istekleri | 6 / 14 | 0 / 4 |
| Tam / kısmi / yetersiz | 7 / 5 / 8 | 20 / 0 / 0 |
| Hedef sayfa kümesiyle birebir eşleşme | 8/20 | 19/20 |
| Önceki 46 soru toplam | 1,208 sn | 0,834 sn |
| 46 soru ortanca / p95 | 17,5 / 59 ms | 10,5 / 50 ms |
| Kaynaklı yanıt / doğru çekimserlik | 38 / 8 | 38 / 8 |

**14,2 katlık fark 20 isteğin toplamında.** Önceki sürümde birkaç uzun model çağrısı vardı. Yeni sürüm bu grupta sohbet üretimine gerek duymadı. Her iki sürümde de 20 ve 46 soruluk gruplarda hazır yanıt önbelleği isabeti sıfırdı. Alfa 17’de en uzun istek, zorunlu bekleme süresinin bulunmadığını kontrol eden beşinci soruydu. 2.347 ms’nin 2.306 ms’si aramaya gitti. 20 örnekte p95 en uzun süreyi dışarıda bırakır.

## İlk tam tur ve değişkenlik

HTML ile CSV ilk tam turun ham sürelerini gösteriyor. İki sürümün kendi içinde ilk ve sıralı turdaki 20 ve 46 yanıtın metinleri ve atıf sayfaları korundu. Metin karşılaştırmasında atıf numaraları ve boşluk farklılıkları göz ardı edildi.

| Grup | Model | Alfa 16 toplam | Alfa 17 toplam | p95 değişimi |
|---|---|---:|---:|---:|
| Bilinen 20 | Açık | 42,835 sn | 3,415 sn | 12.432 → 88 ms |
| Bilinen 20 | Kapalı | 0,807 sn | 0,771 sn | 74 → 72 ms |
| Ana 46 | Açık | 0,817 sn | 1,520 sn | 49 → 108 ms |
| Ana 46 | Kapalı | 0,798 sn | 0,826 sn | 49 → 49 ms |
| Önceki 138, ana grup dahil | Açık | 2,237 sn | 3,241 sn | 46 → 79 ms |
| Özet ve yorum 18 | Açık | 12,312 sn | 11,813 sn | 3.178 → 3.025 ms |
| Ek 30 | Açık | 34,687 sn | 3,765 sn | 12.864 → 638 ms |

İlk turda diğer işlemlerle yük çakışması vardı. Ana 46 soruda Alfa 17 ilk turda yavaşladı ve 100 ms p95 hedefini aştı. Sıralı turda hedefi tuttu. Model kapalıyken de küçük bir toplam süre artışı var. Bu yüzden kısa soruların her makinede hızlandığı söylenemez. 18 özet ve yorumda iki sürüm de altışar sohbet isteği yaptı. Ortanca 32,5 ms’den 40,5 ms’ye çıktı. Bu grupta 17 metin ve sayfaları korundu, 429 yanıtının sunumu değişti.

## Yanıt kalitesi nasıl değerlendirildi?

Sekiz ders PDF’sinin dosya özetleri önceki deneyle doğrulandı. Ana 20 soruda API, Prompt, Tool Calling ve RAG dersleriyle kurgusal ulaşım tarifesi kullanıldı. Diğer dersler önceki kontrol gruplarında yer aldı. Soru grupları aynı sırayla işlendi, takip dışındaki sorularda konuşma bağlamı sıfırlandı. Her iki sürümde aynı metinler ve hedefler kullanıldı. Tam yanıt için istenen bilgi, dayanak, koşullar ve biçim birlikte incelendi. Kısmi yanıt doğru bilgi içeriyor ama istenen bir bölüm eksik. Yetersiz yanıt ana görevi yerine getiremiyor. Bu inceleme tek değerlendiricili ve açık kimlikliydi.

| İstek | Alfa 16 | Alfa 17 |
|---|---|---|
| Hata yönetimini üç maddede özetle | 6.790 karakterlik genel ders özeti | 218 karakterde 400 için düzeltme, 429 için bekleme, 5xx için kontrollü deneme |
| 401 ve 403 için neden ve kontrol | İki işlem aynı açıklamada | Her kod için ayrı neden, kontrol ve atıf içeren tablo |
| Ödeme ve destek talebindeki ortak risk | Tek örnek | İki kayıtta da tekrar riskini ve aynı işlemin iki kez gerçekleşmesini önleme ilkesini bağlıyor |
| Bir öğrenci daha gelirse | 118 TL sonrasında kanıt yetersiz | 2 × 32 + 4 × 18 = 136 TL |
| Öğretmen tarifesi farkı | Başka tarifelerden söz ediyor | Öğretmen fiyatı bulunamadığı için farkın hesaplanamadığını açıklıyor |
| İki hat arasında süre farkı | Tabloyu buluyor | Koru hattı 27 − 19 = 8 dakika kazandırıyor |

Dördüncü soruda 429 için 36. sayfadaki doğru eyleme 26. sayfadaki olası neden de eklendi. Bu nedenle sayfa kümesi birebir eşleşmedi. İki kaynağın yükleme sırası ters çevrildiğinde 20 yanıt ve sayfaları korundu.

- **Önbellek.** Model açık ve kapalı iki deneyde dört konu değişiminde eski yanıt kullanımı 4/4’ten 0/4’e indi. Gerçek tekrarların 4/4’ü her iki sürümde de bulundu.
- **Ek 30.** Hedef sayfa kümesi 4/30’dan 30/30’a çıktı. İlk denemede iki 5xx işlem kuralı ve bir zorunlu süre sorunu görüldü. Düzeltme sonrasında tekrar ölçüldü. Alfa 16’da 10 önbellek isabeti, Alfa 17’de sıfır var. Bu gruptaki eşleşme içerik puanı vermiyor.
- **Eski kontroller.** 138 kaydın 137’sinde karşılaştırılan metin ve sayfalar aynı. Kalan süre farkı yine 13 dakika. Eşli kontrolde 4. sorunun eski hedef etiketi, kaynakta abonman tutarı bulunmadığı için önceki değerlendirmedeki gibi boş kabul edildi. Bu düzeltmeyle iki sürümün de 138 hedefi eşleşti. Ayrı 68 kontrol, 64 varyasyon ve 180 Studio çıktısında karşılaştırılan alanlar korundu.
- **Kayıt sayısı.** 400 satır, iki model ayarında 185’er karşılaştırma ve 30 ek karşılaştırmadan oluşur. Tekrarlar ve örtüşen sorular içerir.

## Doğrulama ve kalan belirsizlikler

Genel koşuda 244 test geçti, model gerektiren üç test atlandı. Bu üç testi de içeren ayrı model koşusunda 5/5 geçti. Chromium’da 8/8 geçti. Tür kontrolü, lint ve üretim derlemesi başarılı. [12 yeni test](../../tests/notebook-alpha17.test.ts) hesap ve kaynak izolasyonunu, yetki iptalini, özet ayrımını ve iptal edilen model çağrısını da kapsıyor. [Tarayıcı testi](../../tests/e2e/alpha17.spec.ts) gerçek PDF ile tabloyu, konu değişimini ve tekrarları deniyor. Durdurma için gecikmeli istek taklit edildi.

Alfa 17 planındaki bağımsız, daha önce görülmemiş her görev sınıfına özel örnek sayıları henüz tamamlanmadı. Soğuk model başlangıcı ayrı ölçülmedi. Bazı denetimler belirli ders yapıları ve Türkçe ifade kalıplarına dayanıyor. Çelişkili belgeler, yeni alanlar, farklı tablo düzenleri ve serbest biçimli çok aşamalı sorular için genelleme doğrulanmadı. Sonraki güvenilir ölçüm için daha önce kullanılmamış derslerle kör değerlendirme ve rastgele sürüm sırasıyla çoklu hız turları gerekli.
