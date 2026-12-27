# LORN V3 Alfa 4 · Kaynak Defteri

## Bu bilgisayarda kullanım

V3'te bir defter açıp en az bir kaynak seçin. Bir soru sorun veya ders özeti çıkarın. Numaralı alıntı, kaynak metnine ve PDF ise ilgili sayfaya götürür. Yanıt sırasında gösterilen kısa bildirim, modelin mi yoksa yerel metin seçiminin mi kullanıldığını belirtir.

Yeni sürüm eski kaynakları otomatik olarak yeniden işlemez. Daha önce taranmış sayfaları atlanmış bir dosyayı tekrar yükleyip eski kopyanın seçimini kaldırın. OCR çıktısındaki sayıları PDF'den doğrulayın.

## Beş değişiklik

1. Sistem tercihi yerel olan kaynak defterlerinde Qwen 2.5 3B kullanılır. Kullanıcının kendi sağlayıcı tercihi korunur. Model erişilemezse doğrudan alıntı veya yeterli kanıt bulunamadığı bilgisi döner.
2. BM25 ve karakter benzerliğinden gelen adaylar EmbeddingGemma ile yeniden sıralanır. İlk 24 aday ve sıralamaya yayılmış en fazla 12 ek aday değerlendirilir. Uzun belgelerde her parça için vektör araması yapılmaz. Vektörler süreç belleğinde en fazla 1536 kayıt olarak tutulur.
3. Model metninde her satırın geçerli kaynağa atıf yapması gerekir. Yeni sayı, zayıf kelime eşleşmesi ve bazı olumsuzluk uyuşmazlıkları kontrol edilir. Bu kontroller anlamsal doğruluğu garanti etmez. Basit toplamlar aynı birime sahip tamsayılarla sınırlıdır. Farklı alt grupların aynı birimi taşıması yanlış toplama yol açabilir.
4. Bölüm, ünite, numaralı başlık ve Markdown başlıkları aranır. Belge başı ve sonu dahil en fazla 24 parça örneklenir. Seçili cümleler bölüm ve sayfa bilgisiyle gösterilir. İlk 12 parçanın kısa kesitlerinden doğrulanabilen bir ana fikir de eklenebilir. Bu yöntem kitabın tamamının satır satır incelendiği anlamına gelmez.
5. PDF'nin metin katmanı boş olan sayfaları Poppler ve Türkçe/İngilizce Tesseract kullanılarak okunur. Metin katmanı bulunan sayfalarda tarama tekrarlanmaz. Dosya başına en fazla 20 taranmış sayfa, yaklaşık 110 saniyelik işlem bütçesi ve süreç başına iki eşzamanlı OCR işi vardır. El yazısı, karmaşık tablo ve bozuk taramalar için başarı ölçülmedi.

## Doğrulama

| Deney | Sonuç |
| --- | --- |
| İlk altı soru | Önce 3/6, sonra 6/6. 45 fide hesabı, 532 nm ve eksik yıl bilgisi dahil |
| Dört yeni metin | İlk deneme 13/14. Türkçe eş anlamlı desteğinden sonra 14/14 |
| Ayrı üç metin | İlk denemede 10/10. pH, nem, çimlenme ve kaynakta olmayan iki bilgi dahil |
| OCR | Sadece görüntü içeren PDF ve metinle taramayı birleştiren PDF. İkinci sayfada 742 ve 23 doğru okundu |
| Bölümler | 60 sayfadaki altı başlık ve son sayfa 24 parçalık seçimde korundu |
| Kaynak denetimi | Geçersiz atıf, atıfsız satır, aynı paragraftan yanlış sayı, kaynaksız sayı ve ilgisiz metin reddedildi |

30 soru kısa, yapay ders notlarıyla test edildi. İlk 20 örnek geliştirmede kullanıldı. Son 10 örnek düzeltmeler tamamlandıktan sonra hazırlandı. Denetim beklenen ifade, kaynak veya atıfsız çekimser yanıt üzerinden yapıldı. Tüm yanıtların her cümlesini doğrulayan bağımsız bir uzman incelemesi yapılmadı.

## Yeniden çalıştırma

Yerel sistemde Ollama, qwen2.5:3b, embeddinggemma:latest, pdftoppm, tesseract, tur ve eng dil verileri bulunmalıdır. V3 .env dosyasındaki LORN_NOTEBOOK_AI=1, npm start sırasında yalnızca 127.0.0.1 üzerindeki 11439 portunu kullanır. Başka bir sağlayıcı seçilirse o sağlayıcının veri işleme koşulları geçerlidir. Sistem tercihi yerel kaldığında ders belgeleri yerel modellerle işlenir.

- Standart kontroller için `npm run typecheck`, `npm run lint`, `npm run build` ve `npm test -- --minWorkers=1 --maxWorkers=2` kullanın.
- Yerel model sunucusu çalışırken `LORN_NOTEBOOK_AI=1 npm test -- tests/notebook*.test.ts --minWorkers=1 --maxWorkers=1` komutu ek model testlerini çalıştırır.
- `LORN_NOTEBOOK_AI=1 npm run test:e2e` geçici veritabanında Chromium ile çalışır. Karma PDF testi 742 değerini ve atıftaki ikinci sayfayı doğrular.
