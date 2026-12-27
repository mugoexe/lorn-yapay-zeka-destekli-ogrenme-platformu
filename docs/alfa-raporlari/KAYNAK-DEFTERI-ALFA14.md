# LORN V3 · Kaynak Defteri Alfa 14

[Yanıtları yan yana aç](storage/alfa14/alfa13-alfa14.html) · [CSV](storage/alfa14/alfa13-alfa14.csv) · [Ölçüm arşivi](storage/alfa14/olcum14.zip) · [Alfa 14 planı](KAYNAK-DEFTERI-ALFA14-PLAN.md)

## 1. Aynı 12 PDF’de ne değişti?

Sekiz gerçek ders dosyası ve önceki değerlendirmedeki dört kurgusal PDF’nin SHA-256 değerleri doğrulandı. Arşiv, Ulaşım, İklim ve Yayın için 52 tek kaynak sorusu, 8 ortak soru ve gerçek dersler için 8 yeni soru var. Ortak sorular ayrıca ters yükleme sırasında çalıştırıldı. Her koşu 76 yanıt içeriyor. Her soruda sohbet bağlamı sıfırlandı.

| Ölçüt | Alfa 13 | Alfa 14 | Hedef |
|---|---|---|---|
| Tek belge, tam yanıt | 23/40 | 40/40 | 36/40 |
| Tanım ve doğrudan bilgi | 14/16 | 16/16 | — |
| Koşul, sıra ve çok parçalı sorular | 2/8 | 8/8 | 7/8 |
| Sayısal yanıt, işlem ve birim | 7/16 | 16/16 | 14/16 |
| Tek belgede hedef sayfa | 30/40 | 40/40 | — |
| Bilgi yokken doğru çekimserlik | 8/12 | 12/12 | 11/12 |
| Ortak sorular, ilk sıra | 2/8 | 8/8 | 7/8 |
| Ortak sorular, ters sıra | 2/8 | 8/8 | 7/8 |
| Gerçek derslerdeki yeni sorular | 4/8 | 8/8 | 7/8 |

İlk üç alt grup 40 soruyu oluşturuyor. Tam yanıtta beklenen bütün bilgiler, doğru birim, geçerli koşul ve ilgili sayfa arandı. Doğrudan kanıt cümlesi de soruyu açıkça cevapladığında tam sayıldı. Eksik parçaya kısmi, ters veya ilgisiz sonuca yetersiz verildi. Kaynak dışında atıfsız çekimserlik arandı. Her iki model ayarında da tam yanıt sayısı aynı. Sadece doğru sayfayı bulmak yeterli sayılmadı.

**Kapsam** · Bunlar geliştirme sırasında incelenmiş örnekler. Puanlar beklenen cevap ve çıktı incelemesine dayanıyor. Bağımsız iki eğitmenin kör puanlaması ve öğretmen uyumu için hedeflenen 27/30 ölçümü yapılmadı. Genel başarı yüzdesi veya NotebookLM karşılaştırması olarak yorumlanmamalı.

## 2. Beş geliştirme ve örnekler

**1 · Koşullar ve görevler.** Gece seferinde genel 45 dakikalık aktarma kuralının yanında gece istisnası da geliyor. Teslim formunu imzalayan kişi ve numarayı veren görevli ayrı ayrı gösteriliyor. Belirli bir tutarı veya ölçüyü doğrulayamayan yanıt, başka bir tutarı aynı hizmete bağlamıyor. Modelin olumsuzluk eklediği veya kaldırdığı yanıtlar yeniden denetleniyor.

**2 · PDF okuma.** Kesilen satırlar aynı kaynak parçası içinde birleştiriliyor. Başlıklar, sıralı listeler ve altbilgiler ayrılıyor. Tırnak içindeki örneğin ikinci cümlesi korunuyor. Atıf görünümünde uzun parçayı genişletmek mümkün. Prompt dersinde 5 soru, Tool Calling dersinde 6 adım kaynak sırasıyla geliyor.

**3 · Birden fazla kaynak.** Tarih çatışmasında Arşiv belgesindeki 12 Ekim ve Yayın belgesindeki 14 Ekim ayrı kanıtlarla veriliyor. Revizyon bilgisi bulunmadığında geçerli tarih seçilmiyor. Yağış gözlemi ve ulaşım kuralından doğan beklenti çıkarım olarak etiketleniyor. Belge adlarının soruda bulunması ve eşleşebilir cümleler bu yaklaşımı güçlendiriyor.

**4 · Hesaplama.** İki belgenin toplamları 60 ve 100, fark 40 adet. Sıcaklığı en düşük istasyon Ada ve aynı satırda nem %70. Nem ranjı 30 yüzde puan. Turnike ile vapur arasında 25 dakika var. İstatistik örneği 50 × %40 + 70 × %60 = 62 sonucuna ulaşıyor. Satır, sütun ve birimler kontrollü kalıplarla okunuyor. Karmaşık veya taranmış her tablo için doğruluk garantisi yok.

**5 · Kişisel çalışma.** Studio sınavında bir yanlışın ardından “Bu yanlışla çalış” ile aynı kanıta bağlı çalışma açılıyor. Kişisel oturumlar ve sınav seçimleri ortak puanlama işlevini kullanıyor. Konu, işlem, birim ve istisna ipuçları ile farklı bir deneme sunuluyor. 403 örneğinde ikinci soru eğitmen sayfasına girmeye çalışan öğrenci hakkında. Belirsiz kısa yanıtta puan verilmeden netleştirme isteniyor. Defter sahibi eğitmen veya yönetici “Eğitmen yanıt anahtarı” bölümünde ilgili kaynak sürümüne alternatifler ekleyebilir. Önceki notlar korunur. Kabul listesi ve yazım normalizasyonu kullanılır. Serbest ifadelerin her anlam eşdeğerliğini tanımaz. Kart kontrolleri eksik, değişmiş, erişilemeyen ve desteklenen kalıplarda çelişen kanıtları engeller.

## 3. Tekrarlar ve yanıt süresi

Alfa 13’ün kayıtlı koşusu ile Alfa 14’ün üç koşusu aşağıda. Süreler milisaniye cinsinden soru hizmetine aittir. Dosya yükleme ve tarayıcı süresi hariçtir. P95 en yakın üst sırayı gösterir. Model açıkken de yerel kurallar önceliklidir. Reddedilen model yanıtları yerine kaynak metni gösterildi. Makine yükü ve modelin bellekte hazır olması değiştiği için kesin hız kazanımı çıkarılamaz.

| Sürüm ve koşu | Model | Ortanca | P95 | Model yanıtı | Doğrulanamayan veya geçersiz |
|---|---|---|---|---|---|
| Alfa 13 · 1 | Kapalı | 7 | 43 | 0 | 0 |
| Alfa 13 · 1 | Açık | 74 | 6219 | 11 | 15 |
| Alfa 14 · 1 | Kapalı | 7 | 34 | 0 | 0 |
| Alfa 14 · 1 | Açık | 81.5 | 4342 | 10 | 2 |
| Alfa 14 · 2 | Kapalı | 7 | 33 | 0 | 0 |
| Alfa 14 · 2 | Açık | 51 | 2465 | 10 | 2 |
| Alfa 14 · 3 | Kapalı | 7.5 | 37 | 0 | 0 |
| Alfa 14 · 3 | Açık | 46.5 | 2083 | 10 | 2 |

Fizik raporunun kapağında bulunması gereken beş bilgi için ara sürümde model “yer almamalıdır” ifadesini ekledi. Olumsuzluk denetimi sonrasında üç koşuda da doğru kaynak alıntısına dönüldü. Model kapalı üç zaman ölçümünden sonra ek düzenlemelerle tekrarlanan 76 soruda metinler aynı kaldı. Model açık üç ölçüm son anlam denetimini içeriyor. CSV’de Alfa 13 için 152 ve Alfa 14 için 456 satır var.

## 4. Ek kontroller ve sınırlar

Önceki 64 soru koşusunda metin ve atıf sayfaları değişmedi. Sekiz dersin 12 kaynak düzeninde üretilen 180 özet ve Studio çıktısı Alfa 13 ile eşleşti. 3.057 kaynak, sayfa ve sürüm kontrolü ile 1.686 metin eşleşmesi geçti. Ses ve videoda metinler karşılaştırıldı. Seslendirme veya görüntü kalitesi bu testin kapsamı dışında.

API, Prompt, Tool Calling, RAG ve Ekosistem PDF’lerinin her birindeki en uzun altı çok satırlı tanımın 30/30’u sayfa metniyle tam eşleşti. Eski kısa konum setinde 28/30 eşleşme var. “Hava pompası” ve “Grubun Ortalaması” aynı sayfada birden çok kez geçiyor. Bu durumda otomatik vurgu gösterilmiyor. 30 alıştırmanın kendi cevap anahtarıyla tutarlılığı da kontrol edildi.

Ek olarak hazırlanan Botanik, Seramik, Müzik ve Denizcilik belgelerinde model kapalı 12 bilgi sorusunda Alfa 13 sonucu 7/12, Alfa 14 ilk koşusu 10/12 idi. “Kaç dakika önce?” ile özel durumdaki zorunluluk düzeltmelerinden sonra 12/12 oldu. Kaynakta karşılığı bulunmayan dört soruda tüm koşularda 4/4 çekimserlik görüldü. Bu küçük setin son koşusu da artık geliştirme ekibinin gördüğü bir testtir.

V3 üretim derlemesi, TypeScript ve ESLint geçti. Model kapalı pakette 206 test geçti. Bu çalıştırmada atlanan 3 model testi açık koşuda yeniden çalıştırıldı. İki ayrı metin grubunda 14/14 ve 10/10 yanıt ve kaynak beklentisi karşılandı. Beş Chromium senaryosu geçti. Mobil ekranda yanlış cevap, netleştirme, yeni durum, yeniden açma ve Studio’dan çalışmaya geçiş doğrulandı.

## 5. Uygulamada dene

API PDF’sini seçip “HTTP 401 ile 403 durum kodlarının farkı nedir?” sorusunu yeni mesaj olarak gönder. 403 atfından “Bu alıntıyla çalış · 3 soru” seçeneğini aç. İlk soruda 40 yazarsan netleştirme, 401 yazarsan yeni bir durum görürsün. Eski kayıtlı sohbetler ve tamamlanmış denemeler otomatik olarak yeniden yazılmaz.
