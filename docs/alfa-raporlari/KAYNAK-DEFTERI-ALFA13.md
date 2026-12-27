# LORN V3 · Kaynak Defteri Alfa 13

[Alfa 12 ve 13 yanıtlarını aç](storage/alfa13/alfa12-alfa13.html) · [CSV](storage/alfa13/yanitlar.csv) · [Deney arşivi](storage/alfa13/olcumler.zip) · [Başlangıç planı](KAYNAK-DEFTERI-ALFA13-PLAN.md)

## Deneme

1. [Kaynak Defterleri](http://127.0.0.1:3300/notebooks) içinden 3. hafta API PDF’sini seç. “HTTP 401 ile 403 durum kodlarının farkı nedir?” diye yeniden sor. Eski kaydedilmiş sohbetler otomatik olarak güncellenmez.
2. 403 satırındaki atıf numarasına tıkla. PDF’nin 26. sayfasında vurguyu incele. **Büyüt** ile ayrıntıyı gör. Sayfada birden fazla olası yer varsa belge vurgusuz gösterilir.
3. **Bu alıntıyla çalış · 3 soru** ardından **Başla veya devam et** ile derse gir. Aynı alıntı ve düzeyi seçerek oturuma devam edebilirsin. Yanıtları kontrol ettikten sonra **Tekrar kartı oluştur** ile kişisel çalışma setine ekle.
4. İki derste geçen bir kavramı incelemek için ilgili PDF’leri birlikte seç. “API ve Tool Calling derslerinde Idempotency örneklerini karşılaştır. Her derste hangi kaydın tekrarlanması önleniyor?” sorusunu dene.

## Neler değişti?

- **Yanıt kapsamı** — Kişi ve iletişim bilgisi sorularında alan ve değer birlikte aranıyor. Birden çok HTTP kodu, sıralı işlemler, listeler ve iç içe kavram adları ayrı değerlendiriliyor.
- **Birden fazla kaynak** — Uzun soruların bölümleri için kaynak başına ek metinler aranıyor. Aynı kavramın farklı derslerdeki tanımı, örneği ve gerekçesi dosya adı ile ayrı sunuluyor. Ortak terim tek başına bir nedensellik iddiası oluşturmuyor.
- **Sayısal cevap** — Desteklenen tablolarda ortalama, toplam, fark, ranj ve bazı etiketli örneklerde Z puanı hesaplanıyor. Sayı, birim ve uygulanan işlem gösteriliyor. Standart sapma sıfır veya eksikse bölüm yapılmıyor.
- **Kanıt önizlemesi** — PDF dosyasının erişimi, seçimi, sayfası ve sürümü sunucuda kontrol ediliyor. Poppler araçlarıyla görüntü ve sözcük koordinatları çıkarılıyor. Eşleşme belirsizse vurgusuz sayfa, araçlar kullanılamazsa özgün PDF bağlantısı kalıyor.
- **Kişisel çalışma** — Kısa cevap, çoklu seçim, boşluk doldurma ve kısmi puanlama alıntı penceresine eklendi. Uygun başlıklarda tanım ve örnekler, durum kodlarında ise ad ve açıklamalar eşleştiriliyor. Yanlışlar önce tekrar ediliyor. Aynı kartın tekrar oluşturulması engelleniyor. Studio’nun eski sınavları korunuyor. Şema değişikliği gerekmiyor.

## Karşılaştırma

| Ölçüm | Alfa 12 | Alfa 13 |
|---|---|---|
| Tam yanıt | 5/16 | 16/16 |
| Beklenen sayfaların tamamı | 9/16 | 16/16 |
| Kaynakta olmadığı açıkça belirtilen sorular | 6/8 | 8/8 |
| İki dersin dayanağı ve gerekli bilgi, iki yükleme sırasının her birinde | 0/4 | 4/4 |
| Daha önceki ayrı sette hedef sayfalar | 16/16 | 16/16 |
| Model açıkken tek PDF için ortanca servis süresi | 2.040,5 ms | 805 ms |
| Model kapalıyken tek PDF için ortanca servis süresi | 15,5 ms | 36 ms |

Sekiz PDF 344 sayfa içeriyor. Ana deneyde 16 yanıtlanabilir, sekiz kaynaksız ve dört çok kaynaklı soru var. Dört çok kaynaklı soru iki farklı yükleme sırasıyla denendi. Alfa 13 için model açık ve kapalı üçer koşu, toplam 192 yanıt karşılaştırıldı. Üç ölçüm geliştirme sırasında alındı. Son değişiklikler kişisel alıştırma ve önizleme görünümüne yönelikti. Atıf numaraları dışında üçer koşudaki ana yanıt metinleri aynı kaldı. İki model ayarı için birer koşu ile sekiz ek soru, raporda 72 yan yana karşılaştırma oluşturuyor. Kaynak ve model etiketi CSV’de bulunuyor.

**Örnekler** — 401 ve 403 için ayrı açıklamalar alındı. API anahtarı sorusunda ortam değişkeni örneği yerine iptal ve yeniden oluşturma adımları bulundu. Fizikte üç ayak ile ark üreteci birlikte geldi. İstatistikte ranjlar 4 ve 6, fark 2 puan. Z puanları +1 ve −1. İki dersli Grounding sorusunda Prompt s. 35 ile RAG s. 32 birlikte gösterildi.

**Kapsam** — Alfa 12’nin kayıtlı sonuçları ve önceden belirlenen beklentiler kullanıldı. Tam yanıt kararı gerekli unsurların tek değerlendirici tarafından incelenmesine dayanıyor. Ek sekiz ifade biçiminin beşi başlangıçta, sekizi düzenlemeden sonra beklentiyi karşıladı. Hedef sayfa dışındaki bir sayfada eşdeğer örnek varsa sayfa ölçütü onu saymaz. Örneğin Ekosistem dersinde 32 ve 33. sayfalarda 34. sayfadakilerden farklı geçerli Latency ve Throughput örnekleri de mevcut.

**Performans** — Yerel model açıkken birçok soru doğrudan ders kurallarıyla yanıtlanabildi. Bu nedenle bekleme kısaldı. Model kapalıyken ek arama maliyeti ortancayı 20,5 ms artırdı. Süreler tek makinede yükleme ve tarayıcı hariç alındı. Alfa 12 için ayar başına tek ölçüm serisi var.

## Doğrulama ve sınırlar

- Yirmi yeni sayısal örnek, ayrıca sıfır ve eksik standart sapma ile sütun ayıracı kaybolmuş tablo denendi. Birden çok sayfaya bölünmüş ve karmaşık birleştirilmiş hücreler için tam destek yok.
- Sekiz PDF’de 30 önceden seçilmiş ifade için metin ve sözcük koordinatı kontrolü yapıldı. 28 konum bulundu. “Hava pompası” ve “Grubun Ortalaması” kısa ifadelerinde güvenilir tek konum bulunamadı. Bu denetim tüm cevap cümlelerinin doğru işaretleneceği anlamına gelmez.
- Beş dersten on kavram ve 30 alıştırma için anahtar ve otomatik puanlama kontrol edildi. Kısa cevapların değerlendirmesi Türkçe yazım normalizasyonu kullanıyor. Serbest anlatımın anlamsal doğruluğu ölçülmüyor. Yeterli kanıt yoksa oturum oluşturulmayabilir.
- 12 kaynak düzeninde 180 özet ve Studio çıktısı Alfa 12 ile aynı kaldı. Ses ve video için yalnızca metinler karşılaştırıldı.
- Dersler ve sorular geliştirme sırasında görüldü. Bağımsız eğitmen onayı ve daha önce kullanılmamış dört dersle kör test yapılmadı. Bu yüzden genel bir kalite puanı verilmedi.

## Yazılım kontrolleri

V3’ün tam proje dizininde sekiz PDF ve altı sunum için gerekli ortam değerleriyle 186 test geçti. Üç model testi yerel Ollama açıkken ayrı çalıştırıldı ve geçti. İki bağımsız Türkçe soru grubunda 24 beklenti karşılandı. Üretim derlemesi, TypeScript, ESLint ve dört Chromium senaryosu geçti. İzole ortamda yapılan Alfa 13 senaryosu PDF vurgusunu, yanlış sürüm isteğinin reddini, telefonda çalışma akışını, oturumun devamını ve tekrar kartı oluşturmayı doğruladı.

[Masaüstünde PDF vurgusu](storage/alfa13/desktop.png) · [Mobil çoklu seçim](storage/alfa13/mobile.png)
