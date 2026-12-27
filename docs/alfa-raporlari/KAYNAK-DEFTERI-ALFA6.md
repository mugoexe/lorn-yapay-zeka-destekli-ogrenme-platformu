# LORN V3 Alfa 6 · Kaynak Defteri

## Grafik okuma

PDF yükleyin, **Tablo ve grafik** bölümünde kaynağı ve sayfayı seçip **Analiz et** düğmesine basın. Sayfadaki tek grafiği inceleyin. Okuyucu, eksen için PDF metin katmanındaki en az üç uyumlu işareti kullanır. Değer etiketini eksenle karşılaştırır. Görselden hesaplanan sayıları yaklaşık gösterir.

| Deneme PDF’i | Beklenen | Okunan |
| --- | --- | --- |
| bar.pdf | 20, 60, 40, 70 | Dört etiket de doğrulandı |
| offset.pdf | 100–180 aralığı | 120, 160, 140, 170 |
| line.pdf | Ocak–Nisan | 20, 60, 40, 70 |
| pie.pdf | %50 / %30 / %20 | %50,1 / %29,9 / %20 |
| broken.pdf | Tutarsız eksen | Sayısal eksen reddedildi |
| columns.pdf | Eksensiz sütunlar | Göreli yükseklikler %25 / %50 / %100 |

Örnekler kontrollü çizimlerdir. Tek renkli bir çizgi, benzer genişlikte dikey sütunlar ve renkleri ayrışan dolu pasta dilimleri hedeflendi. Pasta dilimleri renkle gösterilir. Lejantları otomatik eşleştirme, çok serili grafikler, logaritmik ölçekler ve taramalardaki eksenler doğrulanmadı. Eksen okunamazsa eski göreli sütun görünümü kullanılabilir.

## Sesli özet

**MP3 sesi** menüsünde A tek anlatıcılı Türkçe Piper, B klasik iki sestir. Aynı metinle yapılan dinleme karşılaştırmasında bir kişi A'yı seçti. Bu yerel kurulumda ilk seçenek A oldu. Tercih ve 1–5 doğallık puanı tarayıcıda tutulur. Tarayıcının kendi sesli okuması ayrı çalışır.

Yerel denemede kullanılan DFKI sesinin MODEL_CARD dosyası veri kümesini CC BY-NC-SA 4.0 olarak listeler. Ticari dağıtım öncesinde model ve çalışma zamanı için kullanım haklarını ayrıca doğrulayın. Ses modeli ve Python paketleri Git dışında tutulur.

## Sohbet hafızası

Aynı hesap, defter ve seçili kaynak sürümleri için konulu son 100 kullanıcı mesajından en fazla 12 farklı konu listelenir. 24 saat sınırı kaldırıldı. Takip sorularında otomatik seçim yapılır. **Sohbet hafızası** menüsüyle konuyu kendiniz seçebilirsiniz. **Yeni konu** sıradaki soruyu bağımsız sorar. **Konuları unut** onaylandıktan sonra bu defterdeki kendi konu bağlarınızı temizler. Mesajlar korunur.

## Yeniden kurulum ve test

Grafikler Python 3, OpenCV, NumPy ve Poppler kullanır. Ses için FFmpeg ve klasik seçenekte espeak-ng gerekir. V3 kökünde yerel deneme sesini kurmak için aşağıdaki komutlar kullanılabilir.

```sh
python3 -I -c 'import cv2, numpy'
python3 -m pip install --only-binary=:all: --target storage/voices/runtime piper-tts==1.9.2
base=https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium
for f in MODEL_CARD tr_TR-dfki-medium.onnx tr_TR-dfki-medium.onnx.json
do
  curl -fL "$base/$f" -o "storage/voices/$f"
done
npm run typecheck
npm run lint
npm run build
npm test -- --maxWorkers=2 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm test -- tests/notebook*.test.ts --maxWorkers=1 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm run test:e2e
```

## Sonuçlar

Geçici SQLite üzerinde genel pakette 107 test geçti. Yerel modele bağlı üç test ayrı çalıştırmaya bırakıldı. Model açıkken Kaynak Defteri paketindeki 36 testin tamamı geçti. Bu iki paket ortak testler içerir. Yanıt ve atıf ölçümleri iki kontrollü soru grubunda 14/14 ve 10/10 sonuç verdi. Daha geniş bir kullanıcı veya belge grubunda aynı başarı garanti edilemez.

Üretim derlemesi, TypeScript ve ESLint kontrolleri tamamlandı. Chromium paketinde 14/16 senaryo tek turda geçti. Tekrar geçmişi ve dört rollü keşif senaryoları zaman aşımına uğradı. Tekrar geçmişi yeniden çalıştırmada, keşif testi birkaç denemeden sonra aynı süre sınırıyla 20,8 saniyede geçti. Kesintilerin kesin nedeni belirlenemedi. Mobil grafikler 390 × 844 görünümde, iki ses seçeneği, MP3 oynatma ve indirme, konu seçimi ve unutma masaüstünde sınandı.
