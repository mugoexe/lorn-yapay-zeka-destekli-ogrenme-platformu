# LORN V3 Alfa 7 · Kaynaklı ders anlatımı

## Nasıl kullanılır?

Deftere PDF yükleyin ve kaynak kutusunu işaretleyin. “Bu PDF'i bana özetle” yazmakla özet düğmesine basmak aynı seçili kaynakları işler. “Authentication ile Authorization farkı nedir?” iki kavramı ayrı ayrı örneklerle anlatır. “Exponential Backoff konusunu örnekle açıkla” tanımı, uygulamayı ve gerekçeyi gösterir. Numaralı atıflar ilgili kaynak sayfasını açar.

## Beş değişiklik

1. Türkçe istekler özet, karşılaştırma, açıklama veya kısa soru olarak ayrılır. Yönlendirme sözcük kalıplarıyla yapılır. “Özetleme servisi nedir?” gibi bir soru genel özet komutu sayılmaz.
2. Özet akışı seçili kaynakların tüm kayıtlı metin parçalarını okur. Sayfa içeriğini ayrıştırır, bölümleri belirler ve her bölümden çalışma notları çıkarır. Çok uzun belgelerde bölüm başına en fazla sekiz tanım ve beş ek anlatım adayı kullanılır. On ikiden fazla bölüm varsa sonuç bu seçkiyi belirtir. Bu sayıların hiçbiri her sayfanın özet metninde görünmesini garanti etmez.
3. Tekrarlayan üst ve alt bilgiler, sayfa numaraları, JSON verileri ve slayt etiketleri ayıklanır. Uygun slaytlarda kavramın tanımı, örneği ve gerekçesi birleştirilir. Kodun açıklama satırları korunur. Etiketli tanımlar Studio araçlarının yerel üretiminde de kullanılır.
4. Sistem yerel model modunda Qwen 2.5 7B kullanır. Kullanıcının ayrıca seçtiği sağlayıcı korunur. En az dört yapılandırılmış kavram bulunan belgelerde model en fazla 32 adaydan üç çalışma adımı seçer. Tanımlar, örnekler ve ders notları kaynak metninden oluşturulur. Diğer belgelerde kısa model özeti kaynak metniyle denetlenir. Doğrulanamayan model yanıtı yerine yerel metin gösterilir ve kullanıcı bilgilendirilir. Kesintide modelin sonraki denemesi engellenmez.
5. Konu anlatımında tanım, örnek, gerekçe ve kendini sınama soruları sunulur. Kaynakta yapılandırılmış örnek yoksa modelin açıklaması atıf denetiminden geçmelidir. Bu denetim sözcük ve sayı uyumunu kontrol eder. Her yorumun anlam doğruluğunu kanıtlamaz.

## Yerel kurulum

Bu bilgisayarda model Ollama'ya kuruldu. Yeni bir ortamda yerel defter sunucusu çalışırken aşağıdaki komutlar kullanılabilir.

```sh
OLLAMA_HOST=127.0.0.1:11439 ollama pull qwen2.5:7b
OLLAMA_HOST=127.0.0.1:11439 ollama pull embeddinggemma
```

V3 ortamında LORN_NOTEBOOK_AI=1 ile yerel modeli açın. LORN_NOTEBOOK_MODEL değişkeniyle farklı bir kurulu model seçilebilir. Çalışan V3 veritabanının şeması değiştirilmedi. Eski içerikler otomatik olarak yeniden yazılmaz. Yeni Studio üretimleri önceki sürümün çıktılarından ayrı saklanır. Önceki kart taslakları ve MP3 üretimi için yeni çıktı gerekebilir.

## 42 sayfalık dersle karşılaştırma

Önceki kayıtların dosya özeti yüklenen dosyayla eşleşti. Asıl PDF ve ayrıntılı öğrenci çıktıları Git'e eklenmedi. Dosya geçici SQLite üzerinde yeniden işlendi.

| Ölçüm | Alfa 6 | Alfa 7 |
| --- | --- | --- |
| Sohbetten iki özet isteği | Tek cümle, sırasıyla s. 16 ve 38 | Üç bölüm, 35 farklı sayfaya atıf |
| Özet düğmesi | 24 sayfaya atıf | 42 sayfa incelendi, 35 sayfaya atıf |
| Kartlar | 12 kart, aralarında sayfa başlığı ve kod parçaları var | 14 kavram kartı |
| Sesli ders metni | 3 sayfa | 6 sayfa |
| Zihin haritası | Dosya adına göre dallar | Kavram adına göre dallar |

İki sohbet isteği ve düğme aynı çıktıyı verdi. Aynı belge ve seçim için önbellek kullanıldığı için bunlar üç bağımsız model ölçümü değildir. Öğrenme başarısı veya başka PDF türleri için sayısal puan çıkarılmadı.

| Denetlenen soru | Beklenen PDF sayfaları |
| --- | --- |
| GET ve POST | 11 |
| Authentication ve Authorization | 18, 19 |
| HTTP 429 anlamı ve yapılacak işlem | 26, 36 |
| Timeout | 32 |
| Exponential Backoff | 34 |

## Testi tekrarlama

LORN_COURSE_PDF değişkeni bu derse ait dosyanın tam yolu olmalıdır. Bu değişken yokken dosyaya özgü testler atlanır. LORN_RESULT verilirse test çıktısı belirtilen yerel JSON dosyasına yazılır.

```sh
export LORN_COURSE_PDF="/path/to/lesson.pdf"
npm run typecheck
npm run lint
npm run build
npm test -- --maxWorkers=2 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm test -- tests/notebook*.test.ts --maxWorkers=1 --minWorkers=1
LORN_NOTEBOOK_AI=1 npm run test:e2e
```

Genel pakette 119 kontrol geçti. Üç model testi bu turda atlandı. Model açıkken 47 Kaynak Defteri testi geçti. Paketler ortak kontroller içerir. İki ayrı soru grubunda yanıt ve kaynak eşleşmeleri 14/14 ve 10/10 oldu. Bu sayılar yerel çıkarım ve modelin birlikte kullanıldığı sistemin sonucudur. Kesinti ve geçersiz atıf testinde model yanıtı test koduyla taklit edildi.

Teslim derlemesinde gerçek PDF ile Chromium kontrolü 8,2 saniyede tamamlandı. Sohbet özeti, özet düğmesi, 36. sayfa bağlantısı, sayfa yenileme ve 390 piksel genişlikte örnekli anlatım doğrulandı. Bu süre tek bir model yanıtının gecikmesini göstermez.
