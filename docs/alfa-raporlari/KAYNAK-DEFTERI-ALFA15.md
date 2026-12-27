# LORN V3 · Kaynak Defteri Alfa 15

**Aynı 12 PDF'de sorunun ifadesi değiştiğinde tam yanıt sayısı 9/30'dan 30/30'a çıktı.** Model kapalıyken de aynı başarı görüldü. En büyük kazanım, istenen bilgiyi ve koşulu ayıran kurallar ile işlemi kanıt üzerinden yapan araçlardan geldi. Bu ölçüm Qwen'in tek başına sağladığı bir iyileşme olarak yorumlanamaz.

[Yanıtları yan yana aç](storage/alfa15/alfa14-alfa15.html) · [344 satırlık CSV](storage/alfa15/alfa14-alfa15.csv) · [Deney verisi ve testler](storage/alfa15/deney-alfa15.zip) · [Mobil sınav](storage/alfa15/karma.png) · [Önceki plan](KAYNAK-DEFTERI-ALFA15-PLAN.md)

## Aynı sorularda ne değişti?

| Ölçüm | Alfa 14 | Alfa 15 yerel | Alfa 15 Qwen açık |
|---|---:|---:|---:|
| Aynı hedef, farklı Türkçe ifade | 9/30 | 30/30 | 30/30 |
| Bu grubun tek kurgusal belge bölümü | 3/16 | 16/16 | 16/16 |
| Bu grubun gerçek ders bölümü | 5/8 | 8/8 | 8/8 |
| Bu grubun çoklu belge bölümü, her sırada | 1/6 | 6/6 | 6/6 |
| Ek hesaplar | 0/8 | 8/8 | 8/8 |
| Yanıtlanabilenlerin tamamı | 9/38 | 38/38 | 38/38 |
| Tam hedef sayfa kümesi | 22/38 | 38/38 | 38/38 |
| Bilgi yokken doğru çekimserlik | 5/8 | 8/8 | 8/8 |
| Önceki 76 kontrol, ters sıralar dahil | 76/76 | 76/76 | 76/76 |

Yeniden ifade edilen 30 soru, 8 yeni hesap ve 8 cevapsız soru toplam 46 ayrı hedef oluşturuyor. Her model ayarında aynı 6 ortak soru ters sırada da soruldu. Bu tekrarlar puanı iki kez etkilemedi. Alfa 14 için önceden saklanan model açık ve kapalı deneylerin tamlık sayıları eşitti. API, Prompt, araç çağırma, RAG, yazılım ortamları, ekosistem, fizik ve istatistik PDF'leri ile Arşiv, Ulaşım, İklim ve Yayın belgeleri kullanıldı. PDF yükleme, metin çıkarma, arama, yanıt ve sayfa eşleştirme gerçek V3 servisleri üzerinden geçici SQLite veritabanlarında çalıştı. Sohbet geçmişi her soruda sıfırlandı.

| Örnek | Alfa 14'te sorun | Alfa 15'te kanıtlı sonuç |
|---|---|---|
| En çok hasar ile en yüksek oran | İkisi için de aynı kutu seçilebiliyordu | En çok hasar Güney'de 4 adet. En yüksek oran Batı'da 3/16, yani %18,75. Arşiv s. 3 |
| Pozitif sıcaklıklarda nem | Sıfırın altındaki satır da alındı | Kule ve Vadi için (55 + 40) / 2 = %47,5. İklim s. 3 |
| Nem ne kadar azaldı? | Puan farkı ile oransal azalma karıştı | %70'ten %40'a düşüş 30 yüzde puan, göreli azalma %42,86. İklim s. 3 |
| Bilet tutarı | İki tarife listelendi ama işlem yapılmadı | 2 × 32 + 3 × 18 = 118 TL. Ulaşım s. 2 |
| Poyraz'ın açılışı | Yalnız 14 Ekim verildi | Arşiv s. 3'te 12 Ekim, Yayın s. 2'de 14 Ekim. Revizyon kanıtı olmadan kesin tarih seçilmedi |
| Gezi günü yağmur | Güzergâh kuralı atlandı | İklim s. 2'de gözlem, Ulaşım s. 3'te kural. Yolun uzaması bekleniyor. Gerçekleştiği iddia edilmiyor |
| Input Tokens | Uzun belgenin etkisi anlatıldı | Tanımda prompt, bağlam, geçmiş mesajlar ve ek metinler yer aldı. Ekosistem s. 13 |
| Dönem notu | Ağırlıklı sonuç bulunamadı | 50 × %40 + 70 × %60 = 62. İstatistik s. 10 |

Ana sette her yanıtta beklenen unsurlar, koşullar, işlem, birim ve kaynak sayfaları incelendi. Tam yanıt için tüm unsurlar ve doğru sayfa kümesi arandı. Doğrudan kaynak cümlesi yeterliyse tam kabul edildi. Kaynak dışı sorularda atıfsız biçimde bilgi yetersizliği bildirilmesi arandı. Karşılaştırma verileri metin ve atıf denetimleriyle kontrol edildi. Bu sorular geliştirme sırasında görüldü. Sonuçlar gerçek kullanıcı başarı oranı veya bağımsız uzman puanı değildir.

## Beş geliştirme ve modelin rolü

1. **Türkçe istek çözümleme.** Soru alt isteklere ayrılıyor. Zaman, sıra ve istenen alan saklanıyor. Eş anlamlı ifadeler aramada birlikte değerlendiriliyor.
2. **Kanıt kontrolü.** Atıf numaraları, tarih, sıra, hizmet, belirli koşullar ve liste uzunluğu yerel ve model yanıtlarında denetleniyor. Seçili bölümler tekrar sıralanabiliyor. Destek yetersizse yanıt sınırlandırılıyor. Kaydedilmeden önce erişim ve kullanılan kaynakların sürümleri yeniden kontrol ediliyor. Tartışmalı bilgiye dayalı kartlar reddedilebiliyor.
3. **Hesap araçları.** Tablo aracı ve analiz ekranı aynı sayısal tablo okuyucusunu kullanıyor. Satır seçimi, oran, ağırlık, birim maliyet ve ara işlemler görünür. Sıfır payda, boş hücre, yinelenen etiket ve birim uyuşmazlığı test edildi.
4. **Ortak kaynaklar.** Olay, tarih, gözlem ve kural birden çok belgede eşleştiriliyor. Dosya ismi olmadan çelişki ve koşullu çıkarım senaryoları, ilgisiz üçüncü belge ve iki sıralama sınandı.
5. **Karma sınav ve kişisel tekrar.** Studio → Test → Karma sınava geç. Uygun alıntılarda kısa cevap, çoklu seçim ve boşluk doldurma açılıyor. Uygun alıntı yoksa klasik seçim korunuyor. Belirsiz yanıt puanlanmadan netleştirilebiliyor. İlk puan, son puan, beceri, aynı yanıtın tekrarı ve en erken 24 saat sonraki tekrar izleniyor. Öğretmenin eşdeğer cevapları aynı kaynak sürümüne bağlı ve düzeltme geçmişi yalnız yetkili sahibine açık. Eski kayıtlar okunabiliyor.

### Sınırlandırılmış araç çağırma

Seçili kaynaklardan ilk adayları V3 getirir. Model etkinse çok bölümlü veya işlem gerektiren sorularda model, alt sorguları ve arama, hesaplama, karşılaştırma araçlarını JSON biçiminde önerebilir. Liste ve uzunluk sınırları şemayla doğrulanır. Araçlar sunucuda çalışır. Modelin yazdığı sayılar işlem girdisi kabul edilmez. Plan geçersizse yerel yol devam eder. Gerektiğinde adaylar bir kez daha sıralanır. Açık uçlu yanıtta model taslağı metin desteği ve tamlık denetiminden geçer. Hesap ve doğrudan kanıt sonuçları yerel üretilebilir. Özetlerin kendi akışı korunur.

Bu geçişte Qwen ağırlıkları eğitilmedi. Yeni akış uygulamanın yönettiği sınırlı araç seçimi ve kanıta dayalı üretimdir. Sağlayıcının yerleşik function calling arayüzüne bağımlı değildir. Mevcut sağlayıcı ayarları kullanılabilir. Canlı doğrulama yalnız yerel Ollama ve Qwen 2.5 7B ile yapıldı. Harici sağlayıcılar sınanmadı. PDF'ler bu deneme için dış servise gönderilmedi.

### Hız ve pratik seçim

| 46 soruda yanıt süresi | Alfa 14 medyan / p95 | Alfa 15 medyan / p95 |
|---|---:|---:|
| Model kapalı | 12 / 47 ms | 26 / 120 ms |
| Yerel Qwen açık | 156 / 6.249 ms | 1.302 / 5.135 ms |

Model açıkken 46 sorudan 44'ünde plan kabul edildi. İki ders sorusunda yerel plana dönüldü. Planlarda arama yanında 6 hesaplama çağrısı seçildi. Ortak belge çözümlerinde yerel kurallar devreye girdi. Son yanıtların 36'sı kaynak ve işlem araçlarından, 8'i çekimserlikten, 2'si denetimi geçmeyen taslak yerine kaynak alıntısından geldi. Atıf sıra numaraları çıkarıldığında ana sette iki ayarın metinleri eşleşti. Modelin katılması bu pakette tamlığı artırmadı. Hız için bu soru tiplerinde yerel yol avantajlı. Önbellek, yük ve eşzamanlı derleme süreleri etkileyebilir. Tek koşudan kesin performans genellemesi yapılamaz.

## Dört ek dersle sınama

Ana geliştirmeden sonra Dokuma, Koro, Kıyı ve Üretim adlarıyla dört yeni kurgusal PDF hazırlandı. Sorular ve beklenenler ilk çalıştırmadan önce sabitlendi. Burada yalnız model kapalı ölçüldü.

| Grup | Hedef | İlk koşu | Düzeltme sonrası tekrar |
|---|---:|---:|---:|
| Tek kaynak | 36/40 | 39/40 | 40/40 |
| Cevapsız | 11/12 | 10/12 | 12/12 |
| Ortak soru, ilk sıra | 7/8 | 6/8 | 8/8 |
| Ortak soru, ters sıra | 7/8 | 6/8 | 8/8 |

İlk koşuda “en derin” ifadesi çözülemedi. Öğrenci bileti yerine farklı tarifeler gösterildi. Olmayan renk için tüm satırlar toplandı. Ortak tanım karşılaştırması ile iki kişinin adlarını eşleştirme eksik kaldı. Üstbilgi ayrıştırma, ölçü sıfatları, satır filtresi ve hizmet kontrolü iyileştirildi. **İlk denemede iki hedef kaçtı.** Aynı soruların sonraki başarısı bağımsız doğrulama sayılmaz.

## Doğrulama ve kalan sınırlar

- V3 model kapalı paketi 224 geçti. Bu ayarda atlanan üç test, model açık ek pakette çalıştı. Ek paket 5/5 geçti. İki ayrı metin setinde 14/14 ve 10/10 yanıt ve kaynak eşleşti.
- Üretim derlemesi, ESLint, TypeScript ve 6 Chromium senaryosu geçti. Mobil karma sınavda netleştirme, yanıtı kaydetme, tekrar açma ve soru değiştirme sınandı. Yetki, yinelenen istek, tek kart ve sürüm değişimi ayrıca denetlendi. Gecikmeli tekrar testinde zaman simüle edildi.
- Eski 64 soruda yanıt metinleri ve sayfa listeleri korundu. 12 kaynak düzeninde 180 özet ve Studio çıktısı eşleşti. 3.057 dayanak kontrolü ve 1.686 metin denetimi geçti. Ses ve video için metinler karşılaştırıldı. Eski kısa alıntı konumlarında 28/30 eşleşme var. “Hava pompası” ve “Grubun Ortalaması” birden fazla konumda geçtiği için otomatik vurgulanmıyor.
- 344 satır, ana setin 104 karşılaştırmasını, önceki 152 kontrolü, eşli kontrollerin 20 karşılaştırmasını ve ek derslerin 68 koşusunu içerir. Eşli karşılaştırmada Alfa 14'ün yalnız kapalı kayıtları mevcut. Ek derslerin iki tarafı da Alfa 15'tir.
- Denetim, tanımlı alanlar ve kaynak eşleşmeleriyle sınırlıdır. Serbest metindeki her anlamsal iddianın doğruluğunu garanti etmez. Arama, seçili adaylarla sınırlıdır. Tanınmayan tablo biçimleri ve çok koşullu sorular için daha geniş değerlendirme gerekir.
- İki bağımsız eğitmenin 30 açık yanıtı değerlendirip uzlaştırdığı çalışma yapılmadı. 27/30 uyum hedefi, gerçek öğrencilerde kalıcılık ve farklı derslerde kör değerlendirme hâlâ açık. Bu nedenle 9,5/10 ürün puanı veya NotebookLM karşısında üstünlük sonucu çıkarılmadı.
