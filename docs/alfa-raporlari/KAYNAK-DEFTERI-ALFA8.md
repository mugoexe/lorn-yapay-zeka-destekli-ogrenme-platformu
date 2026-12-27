# LORN V3 Alfa 8 · Kaynak Defteri

## Deneme akışı

1. PDF’yi ekleyip seçin. **Özet türü** menüsünden kısa, detaylı, akademik veya sınava hazırlık seçin. “Bu PDF’i özetle” menüdeki tercihi kullanır. “Akademik özet çıkar” gibi açık bir tercih o soru için menüyü geçersiz kılar. Varsayılan detaylı özettir.
2. **Sınava hazırlık** ile soruları yanıtlayın, sonra **Cevap anahtarı** bölümünü açın. Özet türleri ayrı önbellek girdileri kullanır.
3. Studio’dan **Bilgi Kartları** üretin. İpucu, tanım ve sayfa kanıtını kontrol edip istediğiniz kartları onaylayın. Kaynak kontrolü onayda tekrar yapılır.
4. **Zihin Haritası** içinde bir dal seçin. Bağlantıları incele menüsünden bir kavram seçerek komşularına gidin. Ok yönü, sağdaki kavramın soldaki kavramın tanım, örnek veya gerekçesinde geçtiğini belirtir. Metni ve sayfa numarasını açarak kontrol edin.
5. **Sesli Özet** ile ders sohbetini açın. **MP3 hazırla** düğmesi tarayıcıdaki sesli okumadan bağımsız çalışır. Okuyucu teknik kısaltmaları sese dönüştürürken açar. Yazılı metin korunur.

## Aynı ders dosyasıyla karşılaştırma

V3 içinde storage/alfa8 klasörüne özel çıktılar kaydedildi. Ders dosyası, çıktı JSON’ları, MP3 ve öğrenci mesajları Git’e eklenmedi. Alfa 7’nin aynı PDF için önceki gerçek test çıktısı ile Alfa 8’in geçici SQLite defteri karşılaştırıldı. Önceki sürümün gerçek kullanıcı kayıtları düzenlenmedi.

| Ölçüm | Alfa 7 | Alfa 8 |
| --- | ---: | ---: |
| Farklı kart başlığı | 14 | 21 |
| Kaynak adından farklı ipucu | 0 | 21 |
| Harita alt öğesi | 6 | 21 |
| Açıklama metniyle gösterilen kavram bağlantısı | 0 | 17 |
| Konuşma sırası | 12 | 24 |
| Sesli dersin atıfta bulunduğu farklı sayfa | 6 | 22 |
| Özet seçeneği | 1 | 4 |
| Detaylı özette kullanılan farklı sayfa | 35 | 35 |

### Özet çıktıları

| Tür | Karakter | Bu ders için içerik |
| --- | ---: | --- |
| Kısa | 481 | 41. sayfadaki altı sonuç |
| Detaylı | 6.790 | 42 sayfa incelendi, üç ana bölüm, örnekler ve tekrar soruları |
| Akademik | 3.058 | Savlar, kavramlar, ilişkiler, uygulama ve kullanılan kaynak |
| Sınava hazırlık | 2.119 | On soru, cevap anahtarı ve dört çıkış sorusu |

Kısa, akademik ve sınava hazırlık çıktıları yerel metin kurallarıyla oluşturulur. Detaylı modda önceki sürümdeki 7B modelin çalışma sırası önerisi devam eder. Tek belgede başarılı bu sonuçlar her sunum şablonuna genellenemez. Başka bir model sağlayıcısı seçilirse Studio içerikleri değişebilir. Yeni Studio sürümü önceden kaydedilen eski MP3 ve kart taslaklarının yeniden üretilmesini gerektirebilir.

### Test kapsamı

- Kartlardaki 21 tanım ve ipucunun aynı sayfa metninde bulunduğu, kartların kaydedilmesi ve sayfa bilgilerinin korunması kontrol edildi.
- Bağlantı kanıtları kaynak sayfalarında doğrulandı. Örnek olarak Idempotency ile Retry arasındaki bağ 35. sayfanın örneğinde görülebilir.
- İki rol için 12 soru ve 12 yanıt hazırlandı. MP3 dosyasının tamamı FFmpeg ile çözüldü. Süre 339,54 saniye, örnekleme 24 kHz, ortalama seviye −17,8 dB, tepe seviye −2,4 dB. Yerel A seçeneği tek sentetik Piper sesi kullanır. Bu kayda dinleyici puanı verilmedi. DFKI eğitim verisinin model kartındaki CC BY-NC-SA 4.0 bilgisi nedeniyle ticari kullanımdan önce izinler incelenmelidir.
- Genel pakette 123 test geçti. Modele bağlı üç test ayrı turda çalıştırıldı. Model açıkken Kaynak Defteri paketinde 52 test geçti. Paketlerde ortak senaryolar var. Bağımsız iki soru ve atıf grubunda sonuçlar 14/14 ve 10/10 oldu.
- Gerçek PDF ile Chromium denemesi 25,9 saniyede tamamlandı. Özet seçimi, sohbetten özet, kaynak bağlantısı, mobil cevap anahtarı, bağlantılar, kart ve ses üretimi kontrol edildi. HTML raporu tüm bölümleri açıkken 390 ve 1440 piksel genişlikte sınandı.

## Tekrarlanabilir test

LORN_COURSE_PDF bu 42 sayfalık üçüncü hafta dosyasını göstermelidir. Değişken yoksa o belgeyi gerektiren denemeler atlanır. Çıktı yollarını her deneme için ayrı seçin. Piper kurulumu için Alfa 6 belgesine bakın. Raporun sesi açabilmesi için MP3 dosyasını raporla aynı dizinde ders.mp3 adıyla saklayın.

```sh
export LORN_COURSE_PDF="/path/to/lesson.pdf"
out=$(mktemp -d)
npm run typecheck
npm run lint
npm run build
npm test -- --maxWorkers=2 --minWorkers=1
LORN_NOTEBOOK_AI=1 LORN_RESULT="$out/alfa8.json" LORN_MP3_RESULT="$out/ders.mp3" npm test -- tests/notebook*.test.ts --maxWorkers=1 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm run test:e2e
python3 scripts/compare-course.py storage/alfa8/alfa7.json "$out/alfa8.json" "$out/karsilastirma.html"
```
