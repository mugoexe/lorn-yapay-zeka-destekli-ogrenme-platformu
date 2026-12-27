# LORN V3 · Alfa 13 ve NotebookLM

**Alfa 14 için öncelik, cevapta eksik kalan bilgiyi bulmak ve bunu öğrenciye açıkça göstermek.** Dört yeni PDF’de 40 yanıtlanabilir sorunun 30’unda doğru sayfa bulundu. Bunların yedisinde istenen bilgi eksik veya yanıltıcı kaldı. En önemli örnekte gece seferi için sorulan soruya genel aktarma kuralı döndü. Aynı sayfadaki istisna cevabı değiştiriyordu.

[Yanıtları karşılaştır](storage/alfa14/inceleme.html) · [CSV](storage/alfa14/yanitlar.csv) · [Test belgeleri ve betikler](storage/alfa14/deney.zip) · [Önceki Alfa 13 raporu](KAYNAK-DEFTERI-ALFA13.md)

Google, NotebookLM’i [Gemini Notebook adıyla sürdürüyor](https://workspaceupdates.googleblog.com/2026/07/notebooklm-now-gemini-notebook.html). Google tarafını resmî ürün belgeleri üzerinden, LORN tarafını kod ve yerel testler üzerinden değerlendirdim. Google’a PDF göndermedim. Aynı soruların Google’da ne kadar doğru yanıtlandığı ölçülmedi. Duyurulan özelliklerin erişimi hesap, ülke, dil, cihaz ve dağıtım aşamasına bağlı olabilir.

## 1. Alfa 13 yeni derslere ne kadar uyum sağlıyor?

V3 sürümü 3.0.0-alpha.13. Test kopyasının src dizini ile asıl V3’ün içeriği eşleştirildi. Her deneyde geçici SQLite kullanıldı. Her soru için sohbet geçmişi sıfırlandı. Ölçümdeki satır sayısı betiklerle, içerik ise tek değerlendirici tarafından kontrol edildi. Önceki ve yeni soru havuzları farklı olduğundan aradaki fark bir sürüm gerilemesi oranı değildir.

| Ölçüm | Alfa 13’ün geliştirme seti | Yeni dört PDF, model kapalı | Yeni dört PDF, model açık |
|---|---|---|---|
| Tek belgede tam yanıt | 16/16 | 23/40 | 23/40 |
| Tek belgede hedef sayfa | 16/16 | 30/40 | 30/40 |
| Kaynakta olmayan bilgiyi açıkça belirtme | 8/8 | 8/12 | 8/12 |
| İki belgede gereken tüm sayfalar | 4/4 | 5/8 | 5/8 |
| İki belgede tam yanıt | 4/4 | 2/8 | 2/8 |

Yeni deneyi Arşiv, Ulaşım, İklim ve Yayın adında dört kurgusal, üçer sayfalık Türkçe ders PDF’siyle yaptım. Belgelerde tanım, düz metin, istisna ve tablo var. Bilerek bir etkinliğe iki farklı açılış tarihi verildi. Sorular ve beklenen yanıtlar koşudan önce sabitlendi. Bunlar daha önce kullanılmamış, kontrollü örneklerdir. Gerçek dersleri temsil eden bağımsız bir kör değerlendirme yapılmadı.

Her ayarda 52 tek belge ve 8 çok belge sorusu var. Çok belge sorularını dosyaları ters sırayla yükleyerek tekrarladım. İlk 60 sorunun paydalarına tekrarlar dahil edilmedi. İki sırada da her ayar kendi içinde sekiz özdeş metin ve aynı sayfaları üretti. Yanlış veya eksik cevaplar da kararlı kaldı. Ayrıca sekiz eski ders PDF’sinin her birine yeni bir soru yönelttim. Toplam 68 farklı soru ve 152 servis yanıtı kaydedildi.

### Soru türleri

| Yeni tek belge soruları | Tam | Kısmi | Yetersiz | Hedef sayfa |
|---|---|---|---|---|
| Kavram tanımı | 4/4 | 0 | 0 | 4/4 |
| Doğrudan bilgi | 10/12 | 0 | 2 | 10/12 |
| Koşul, sıra ve birden fazla istek | 2/8 | 4 | 2 | 7/8 |
| Tablo ve sayısal çıkarım | 7/16 | 1 | 8 | 9/16 |

Tam cevap istenen bilgi, ilişki ve birimleri içerir. Kısmi cevap esas unsurlardan birini sağlar ancak geri kalanını tamamlamaz. Belirleyici bir istisnayı atlayan cevabı yetersiz saydım. Sadece hedef sayfayı bulmak tam puan getirmedi. Tanım sorularında beklenen bilgi tam olsa da aynı paragrafta gereksiz örnek ve altbilgi görüldü. Bu nedenle tamlık, sunum kalitesinin tamamını ölçmez.

### Öğrenci açısından kritik örnekler

| Soru | LORN’un verdiği bilgi | Öğrencinin ihtiyacı |
|---|---|---|
| 18 · Gece ilk 30 dakikada ücretsiz aktarma var mı? | İlk 45 dakika ücretsiz. | Hayır. Gece istisnası genel kuralı geçersiz kılıyor. |
| 25 · Öğrenci kartını yenilemenin bedeli nedir? | Öğrenci bileti 18 TL. | Kart yenileme ücreti verilmemiş. Aynı para birimi farklı hizmetleri eşleştirmeye yetmez. |
| 31 · Arızalı ölçüm ve eksik değer nasıl ele alınır? | Sıfır yazılmaması gerektiği geldi. | Arızalı ölçümün ortalamanın dışında kalacağı da belirtilmeli. |
| 35 · Nem ranjı kaç yüzde puandır? | 70 − 40 = 30 %. | Doğru sayı 30. Birim yüzde puan olmalı. |
| 53 · Serginin açılış tarihi tutarlı mı? | 12 ve 14 Ekim’i doğru belgelerle verdi. | Çelişkiyi açıkça belirtmeli. Hangi duyurunun güncel olduğunu kaynaklar söylemiyor. |
| 55 · Yağmurlu günde müze güzergâhı uzar mı? | Yağış gözlemi geldi. İkinci belge “yağışlı” sözcüğünde kesildi. | Her iki dayanağı tamamlayıp bunun bir çıkarım olduğunu açıklamalı. |
| 60 · İki belgedeki baskı toplamları arasındaki fark? | Yalnız Arşiv toplamı 60. | Yayın 100, Arşiv 60, fark 40. İki tablonun birimleri de adet. |

### Modeli açmak neyi değiştirdi?

Yeni 60 soruda 20 yanıt yerel kurallardan geldi, 18 soruda kanıt yetersiz görüldü. Kalan 22 model denemesinin 11’i kabul edildi, 11’i doğrulamadan geçmedi ve alıntıya dönüldü. Modeli açmak tam yanıt sayısını artırmadı. 59. soruda kapalıyken yağış doğru geldi, açıkken hava notunun yayın tarihi geldi. Aynı puan toplamı her cevabın aynı olduğu anlamına gelmez.

Yeni 60 soruda servis süresinin ortancası model kapalıyken 6 ms, açıkken 74 ms oldu. Yüzde 95’lik süreler 19 ms ve 3.855 ms. Doğrulamadan geçmeyen 11 isteğin toplam servis süresi 31,6 saniye. Süreler tek bilgisayarda birer koşudan, yükleme ve ekran çizimi hariç ölçüldü. Model maliyetini tek başına göstermiyor.

## 2. NotebookLM ile 15 alanda karşılaştırma

| Alan | LORN Alfa 13 | Google’ın belgelediği özellik | Karar |
|---|---|---|---|
| 01 · Kaynak türleri | PDF, TXT, Markdown, yapıştırma, web ve YouTube. Türkçe ve İngilizce tarama desteği. | [Kaynaklar](https://support.google.com/gemininotebook/answer/16215270?hl=en) arasında DOCX, PPTX, CSV, ses, görsel ve Drive dosyaları var. | Öğretmenin slaytı doğrudan yükleyebilmesi önemli. Önce mevcut PDF içeriğini koru. |
| 02 · Ölçek | Yükleme arayüzünde 20 MB. Büyük defterlerde arama ve analiz yolları farklı sınırlar kullanıyor. | [Dosya sınırları](https://support.google.com/gemininotebook/answer/16215270?hl=en) 200 MB veya 500 bin sözcük. [Planlar](https://support.google.com/gemininotebook/answer/16213268?hl=en) 50–600 normal kaynak. | Az sayfalı belgelerle büyük defter performansı hakkında sonuç çıkarma. Ayrı yük testi gerekli. |
| 03 · Arama kapsamı | Seçili kaynaklar, yerel metin araması ve isteğe bağlı anlamsal sıralama var. | [Arama ayarları](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) web’i kapatmaya ve ek başvuru kaynaklarına izin veriyor. | Sınav çalışmasında yalnız seçilen derslere dayanma seçeneğini koru. |
| 04 · Çok adımlı sorular | Alt sorgular var. Koşullu sorularda hedef sayfa 7/8 iken tam cevap 2/8. | [Çok adımlı arama](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) sonuçları ayrı değerlendirip birleştiriyor. | Önce tüm talepleri ve istisnaları denetle. |
| 05 · Belge sentezi | Ortak başlık ve örnekler güçlü. Farklı dersler arasında çıkarım ve çelişki bildirimi eksik. | [Çok belgeli akıl yürütme](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) geniş kaynak gruplarındaki sonuçları birleştirmeyi hedefliyor. | Her iddianın hangi belgeden geldiğini ve hangisinin çıkarım olduğunu göster. |
| 06 · Tablo ve matematik | Tek sütun toplamı, ortalama ve ranj çalışıyor. Koşullu satır, sütunlar arası ilişki ve zaman farkı eksik. | [Google’ın hesaplama açıklaması](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) tabloları işlemek için kod çalıştırıldığını belirtiyor. | Denetlenebilir işlemleri genişlet. Her değerin hücresine geri dönülebilsin. |
| 07 · Atıf ve görsel kanıt | Alfa 13’te özgün sayfa ve sözcük vurgusu var. Önceki test 28/30. | [Sohbet ve atıflar](https://support.google.com/gemininotebook/answer/16179559?hl=en) metin ve görsel dayanaklardan özgün bağlama geçiş sunuyor. | Sıradaki sorun doğru sayfadaki eksik alıntı. Hücre, başlık ve tam koşulu göster. |
| 08 · Kişisel çalışma | Alıntıdan kısa ders, üç soru, kısmi puan, kaldığı yerden devam ve kişisel tekrar kartı var. | [Etkileşimli çalışma](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) özetleri, slaytları, sınavları ve kartları birleştiriyor. | Tek alıntıdan ders bütününe geç. Öğrencinin eksik kazanımını ölç. |
| 09 · Sınav | Kişisel çalışma üç türü destekliyor. Studio sınav şeması tek doğru seçenek indeksi kullanıyor. | [Yeni sınav türleri](https://blog.google/innovation-and-ai/products/gemini-notebook/three-tips-study-gemini-notebook/) ve [test denetimleri](https://support.google.com/gemininotebook/answer/16958963?hl=en) geri bildirim, ipucu ve ilerlemeyi kapsıyor. | Aynı değerlendirme ve kaynak kontrolünü Studio’ya taşı. |
| 10 · Notlar | Kişisel notlar ve cevap kaydı var. Notu bağımsız bir kanıt olarak seçme akışı saptanmadı. | [Seçilen notlar](https://support.google.com/gemininotebook/answer/16262519?hl=en) sohbete, materyallere ve atıflara girebiliyor. | Öğrenci yorumunu özgün ders kaynağından ayırarak isteğe bağlı ekle. |
| 11 · Rapor ve dışa aktarma | Rapor, Markdown indirme, harita ve infografik mevcut. | [Studio](https://support.google.com/gemininotebook/answer/16206563?hl=en) Docs ve Sheets’e aktarabiliyor. Tablo dayanaklarını ayrı sayfada tutabiliyor. | Önce atıflı tablo dışa aktarma. |
| 12 · Sunum ve video | Slayt üretimi ve sahne oynatıcısı var. | [Taslak inceleme](https://blog.google/innovation-and-ai/products/gemini-notebook/co-create-slides-videos/) plan ve görsel biçim üzerinde üretim öncesi geri bildirim sunuyor. | Düzenlenebilir ders planı ve öğretmen onayı sonraki aşama. |
| 13 · Ses | Türkçe yerel ses ve MP3 var. | [Çok konuşmacılı ses özeti](https://blog.google/innovation-and-ai/products/gemini-notebook/immersive-audio-overviews-gemini-notebook/) uygun yetişkin hesapları için beta olarak duyuruldu. | Bu turda ses doğallığı ölçülmedi. Mevcut Türkçe sesi koru. |
| 14 · Etkileşimli içerik | Hazır çalışma görünümleri ve analiz araçları var. | [Etkileşimli siteler](https://blog.google/innovation-and-ai/products/gemini-notebook/interactive-sites/) 18 yaş üstü web kullanıcıları için duyuruldu. Örnekler arasında zaman çizelgeleri ve veri panoları var. | Alfa 14 sonrasında sınırlı, öğretmen denetimli etkileşimli dersler değerlendirilebilir. |
| 15 · Uzun işlemler | Denemeye dönüş var. Sohbet üretimi istek içinde tamamlanıyor. | [Arka planda tamamlama](https://blog.google/innovation-and-ai/products/gemini-notebook/better-quality-speed-gemini-notebook/) bağlantı kesilince çalışmayı sürdürebiliyor. | Uzun üretimlerde iptal ve devam yararlı. Önce faydasız model beklemelerini azalt. |

Google’ın sürüm yükseltme yüzdeleri Google’ın kendi modellerini karşılaştırıyor. LORN’a göre hız, yanıt doğruluğu veya Türkçe dil kalitesi üstünlüğü gösteren bir ölçüm olarak kullanılmadı.

## 3. Eski sekiz PDF’de yeni sorular

Aynı sekiz dersin her birinde bir yeni soru, iki ayarda da aynı değerlendirme sonucunu verdi. **4/8 tam yanıt.** Bu ek kontrol, yeni kurgusal PDF’lerde görülen sorunların bazılarının asıl derslerde de yaşandığını gösteriyor.

| Belge | Soru özeti | Sonuç |
|---|---|---|
| Sistem | Geliştirme ve üretimde veri ve kullanıcı farkı | Karşılaştırma yerine s. 2’deki giriş geldi. Hedef s. 6. |
| API | HTTP Header ve iki örnek | Tam. Authorization ve Content-Type, s. 13. |
| Prompt | İyi bir promptun beş sorusu | Genel amaç geldi. Hedef s. 12’de görev, girdi, bağlam, çıktı ve başarı var. |
| Tool Calling | Yaşam döngüsünün altı aşaması | Başarı oranı geldi. Hedef s. 13. |
| RAG | Chunk Overlap, iki sayı ve sakınca | Tam. 500 token, 50 ortak token ve indeks boyutu, s. 13. |
| Ekosistem | Input Tokens ve dört bileşen | Tam. İstem, bağlam, geçmiş mesajlar ve ek metinler, s. 13. |
| Fizik | Deney raporunun kapak bilgileri | Tam. Beş bilgi birlikte, s. 5. |
| İstatistik | Vize ve final ağırlıklarıyla ortalama | Kanıt yok uyarısı geldi. Hedef s. 10’da 50 × 0,40 + 70 × 0,60 = 62. |

## 4. Alfa 14 için ilk beş geliştirme

**Önce 1 ve 2, ardından 3 ve 4, son olarak 5.** Aşağıdaki eşikler sürüm hedefidir. Henüz geliştirme yapılmadı.

### 1 · Sorunun her bölümünü ve istisnaları denetle

Öğrenci iki kişi, üç adım veya bir istisna sorduğunda bunların her birini arama ve son kontrol listesine ekle. Genel kuralın komşu cümlelerinde “ancak”, “hariç”, “uygulanmaz” gibi ifadeleri kontrol et. Belgedeki sayılı listenin sırasını koru. Ücretin hangi hizmete, sayının hangi varlığa ait olduğunu doğrula. Kısmen bulunan bilgide hangi parçanın bulunmadığını yaz.

**Kod incelemesi** — src/server/ai/inquiry.ts içindeki belirli alan ve liste kuralları sınırlı kalıpları tanıyor. src/server/ai/evidence.ts satır 148–165 aralığında en yüksek puanlı tek ifade baskın olabiliyor. src/server/ai/provider.ts satır 202–245 aralığında yerel ders kararı varsa model çağrısı atlanıyor. Doğrulama hem yerel hem model yoluna uygulanmalı.

**Kabul** — Yeni sette sekiz koşullu veya çok parçalı sorudan en az yedisi tam, 12 kaynaksız sorudan en az 11’i doğru çekimserlik. Gece istisnasında ters sonuca yol açan cevap sıfır. Önceki 16/16 ve 8/8 korunmalı.

### 2 · PDF’de cümleleri, listeleri ve başlıkları bütün olarak oku

Satır sonunda kesilen cümleyi komşu satırla birleştir. Slaytta beş madde varsa listeyi tek kanıt grubu olarak tut. Tekrarlanan altbilgiyi, sayfa numarasını ve sonraki konuya ait örnekleri ayır. Kısa alıntı gösterirken cevabı değiştiren kısmı kırpma. Kaynak görünümünde gerekli parçaya ek olarak tam cümleyi aç.

**Kod incelemesi** — src/server/ai/course.ts içindeki parse işlevi tanım, örnek ve önem etiketlerine göre ilerliyor. İncelenen tanımlarda örnek alanına altbilgi de karıştı. src/server/ai/inquiry.ts satır 249–262 her belge için gövde satırlarını tek tek puanlıyor. Bu, sonda “yağışlı” diye kesilen çıktı için incelenmesi gereken ilk yol.

**Kabul** — Eski gerçek PDF’lerdeki yeni sekiz soruda en az 7/8 tam yanıt. 30 uzun veya çok satırlı alıntıda 28 doğru konum, koşul veya yüklem kesilmesi sıfır. Sürümü değişmiş veya erişimi kaldırılmış bir belgeye yönlendirme olmamalı.

### 3 · Dersler arasındaki ilişkiyi ve çelişkiyi açıkla

Her kaynak için kanıtı ayrı topla. Öğrencinin istediği ilişkinin türünü belirle. İki tarih uyuşmuyorsa farklı tarihleri ve kaynakları ver. Revizyon kanıtı olmadan daha geç tarihi doğru sayma. İki belgeden çıkarılan sonucu “Çıkarım” olarak işaretle. Bir belgenin eksik olduğunu fark edince o belgeye özgü ikinci arama yap.

**Kod incelemesi** — src/server/ai/inquiry.ts ortak kavram ve belge adı eşleşmelerini, src/server/ai/measurements.ts bazı sayısal çelişkileri yönetiyor. Tarih, kural ve istisna için tek bir iddianın tüm desteklerini birleştiren denetim gerekiyor.

**Kabul** — Sekiz çok kaynaklı soruda her iki sırada en az 7/8 tam yanıt. Açılış çelişkisi ve hava durumu çıkarımı doğru iki atıfla birlikte gelmeli. Kaynak kaldırıldıktan sonra eski dayanağın kullanılması sıfır.

### 4 · Sayıların anlamını, birimini ve hangi satırdan geldiğini koru

Tablodan en düşük değeri bulup aynı satırın başka sütununu okuyabilme ekle. Düz metindeki oran, ağırlıklı ortalama, saat farkı ve iki farklı tablonun toplamları için denetlenebilir işlemler tanımla. Yüzde değişimi ile yüzde puanı ayır. İşlem öncesinde girdilerin aynı ölçüyü temsil ettiğini doğrula.

**Kod incelemesi** — src/server/ai/quantities.ts tek sütun seçip uygun ilk tablo cevabını döndürebiliyor. Birden çok tabloyu ilgilendiren soruda ilk ara toplam nihai yanıt olmamalı. src/features/notebook-studio/analysis.ts içindeki tablo ve grafik çözümlemeleriyle aynı satır kimliğini paylaşmak yararlı olur.

**Kabul** — Yeni sayısal grupta en az 14/16 tam yanıt. Mevcut 20 hesap örneği korunmalı. 06.20–06.45 farkı, ağırlıklı 62, 30 yüzde puan, iki tablo arasında 40 adet fark ayrı testler olmalı.

### 5 · Alıntıdan kişisel ders planına geç

Kişisel çalışma ile Studio sınavlarının değerlendirmesini birleştir. Öğrencinin yanlışını konu, işlem, birim veya istisna olarak sınıflandır. Kanıta geri götürüp aynı kavramı farklı senaryoyla yeniden sor. Açık cevaplarda anlamca geçerli alternatifleri öğretmenin belirleyebildiği bir değerlendirme anahtarı kullan. Belirsiz yanıtı yanlış saymadan önce hangi noktanın netleşmesi gerektiğini göster.

**Kod incelemesi** — src/features/notebook-studio/practice.ts içinde üç tür var. Kısa cevap kontrolü normalleştirilmiş metin eşleşmesine dayanıyor. src/server/ai/schemas/studio.ts içinde Studio sınavı tek doğru seçenek indeksi taşıyor. Eski denemeler ve özel tekrar kayıtları korunmalı.

**Kabul** — Öğretmenlerce ayrı puanlanmış 30 soru ve eşdeğer cevaplarla en az 27/30 uyum. Yanlış cevap sonrası aynı beceriyi ölçen farklı soru, oturuma dönüş ve çift gönderimde tek kart kontrolleri geçmeli. Eksik veya çelişkili kaynaktan kesin bilgi kartı üretilmemeli.

## 5. Yayın kararı ve sonraki karşılaştırma

Bugünkü 60 soru artık geliştirme ekibinin gördüğü bir gerileme setidir. Aynı sayılara ulaşmak tek başına genelleme kanıtı olmaz. Önceki plandaki hedefleri koruyarak daha önce kullanılmamış derslerle ikinci bir set hazırlayın. En az 36/40 tam yanıt, 11/12 doğru çekimserlik ve iki yükleme sırasında 7/8 çok kaynaklı tam yanıt arayın. İki değerlendirici sonucu ürün adını görmeden ayrı ayrı değerlendirsin. En az üç koşuda servis süresi, doğrulamadan dönemeyen model yanıtları ve yanlış birim oranı ayrıca raporlansın.

Google ile birebir deney için arşivdeki dört kurgusal belge ve soru listesi kullanılabilir. Aktif Google hesabı ve yetkili yükleme gerekir. İki tarafta web araması kapalı, dil Türkçe, yeni sohbet, aynı kaynak seçimi ve aynı belgelerle çalışılmalı. Google tarafında sonuç alınana kadar ürünlere karşılaştırmalı doğruluk notu verilmemeli.

**Alfa 14 sonrasına ayrılanlar** — PPTX ve CSV içe aktarma, notları kaynak olarak seçme, otomatik güncelleme, dışa aktarma, taslak video ve sunum düzenleme, etkileşimli ders siteleri. Bunlar belgelenmiş ürün farklarıdır. Bu turdaki öğrenci hatalarını en doğrudan ilk beş geliştirme ele alıyor.
