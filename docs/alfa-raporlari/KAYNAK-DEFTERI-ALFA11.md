# LORN V3 · Kaynak Defteri Alfa 11

Bu sürüm [ilk beş geliştirme planını](KAYNAK-DEFTERI-ALFA11-PLAN.md) uygular. Yeni testlerde yeni üretim anahtarı kullanılır. Mevcut mesajlar, setler ve eski sürümün kayıtları otomatik olarak yeniden yazılmaz. Yeni bir veritabanı geçişi gerekmez.

## Hızlı deneme

1. Bir defter açıp ders PDF’lerini seç. Panelin sağ üstündeki sayaç tüm kaynakları hesaba katar. İlk 20 kaynaktan sonra daha fazlasını gösterebilir veya tamamında arayabilirsin. Studio geçmişini 25’er kayıtla genişletebilirsin. Sabit notları ayrı arayabilirsin.
2. **Özet türü → Bağlantılı ders** seç. Belge başına açıklamaları, ortak ifadeleri, ayrımları ve kanıt sınırını incele. Sohbette iki kavramı birlikte sor. API dersinde “Retry ile Idempotency arasındaki farkı açıkla” sorusu 33 ve 35. sayfalara döner. Örnek senaryo ve karşı örnek öğretim amacıyla hazırlanır. Sayfadaki özgün ifadeyi görmek için atıfları aç.
3. **Karşılaştır** içinde 3–12 kaynak seçiliyse tümünü karşılaştırabilirsin. En az iki belgede geçen sözcükleri, her belgenin alıntısını ve eksik eşleşmeleri ayrı incele. İlk 500 parça sınırı bu araçta sürer. İki belge karşılaştırılırken verilen sayısal farkı tarih ve birim açısından kontrol et.
4. **Studio → Test** ile yeni bir sınav üret. Karşılaştırma, nottaki hatayı düzeltme, tanım, uygulama, boşluk ve gerekçe soruları içeriğe ve düzeye göre değişir. Uygun sorularda ipucu isteğe bağlı açılır. Yanıt verdikten sonra kanıtı inceleyip kendi açıklamanı kişisel not olarak sabitleyebilirsin. Bu not yanıtın dayanağını korur ve kendiliğinden belge havuzuna eklenmez.
5. **Yanlışımı tekrar planına ekle** ile yanlışını özel bir çalışma kartına bağla. Aynı kanıta, kavrama ve tanıma sahip özel kart yeniden kullanılır. Sonraki tekrar tarihini bugüne alır, önceki SM-2 değerlerini korur. Kaydedildi bildiriminden sonra pencereyi kapat. **Testi aç** ile son kayda dön. Seçili belgeler değişmişse eski deneme arşiv görünümünde kalır. İlk seçimi geri getirirsen devam edebilirsin. **Tümünü yeniden çöz** o sınavın etkin yanıtlarını sıfırlar.

## Karşılaştırmalı sonuçlar

| Ölçüm | Alfa 10 | Alfa 11 |
|---|---|---|
| 51 kaynaklı defter yeniden açıldığında erişilebilen kaynak | 50 | 51, ayrıca 100/100 kontrolü geçti |
| Son 80 mesajın dışında kalmış ilk sabit not | Panelde görünmüyordu | 250 mesajda erişilebildi |
| Önceki Studio kayıtları | Son 25 | Sonraki sayfada 26. çıktı açılabiliyor |
| Altı sunumun 60 orta düzey sorusunda aynı uygulama kalıbı | 45 | 11 |
| Hızlı sınavı kapatıp sayfayı yenileme | Oturum sıfırlanıyordu | 7. soruya ve seçilmiş cevaba dönüş doğrulandı |

- Altı orijinal yapay zekâ dersindeki 60 soruda 20 karşılaştırma, 15 kavram, 12 hata düzeltme, 11 uygulama ve 2 boşluk sorusu üretildi. Otomatik kontroller her derste en az üç tür ve aynı kalıptan en fazla dört soru buldu. Doğru seçenek için kaydedilen açıklama, birincil kanıt metniyle eşleşti. Bunlar tek doğru seçeneğin veya öğrenme kazanımının bağımsız kanıtı değildir.
- Üç ve altı gerçek PDF’nin normal ve ters yükleme sıralarında atıf kapsamı 3/3 ve 6/6 oldu. Bağlantılı ders metinleri atıf numaraları çıkarıldığında iki sırada da eşleşti. 28 ve 29 atıf kaydı, tüm sayfaların kapsandığı anlamına gelmez.
- Önceki incelemedeki 10 Türkçe örnek hem yerel model açıkken hem kapalıyken geçti. Ek 60 yapay varyasyon doğrudan kanıt katmanında sınandı. Cümle içinde ayrılabilen birden fazla ölçüm, olumsuzlama, farklı kelime sırası ve tarih ile yer adını ayırma kuralları geliştirildi. Dönüşüm mm, cm, metre ve km ile sınırlıdır. Karmaşık ifadelerde yanlış eşleştirme hâlâ mümkündür.
- Yanıtlar kullanıcıya ait test çıktısında saklanır. Sunucu aynı sınavın eski bir sekmeden güncellenmesini reddeder. İki ayrı kullanıcıyla kayıt ayrımı, kişisel not, yanlış kartının tekrarlanmaması ve arşivden geri dönüş kontrol edildi.
- Önbellek testinde ilk sonuç model kesintisinden sonra yerel metne döndüyse ikinci istekte yeni deneme beklenir. Doğrulanmış özette ve yerel kısa özette önbellek isabeti beklenir. Üretim önbelleği bu test değişikliğiyle değiştirilmedi.

## Tekrar çalıştırma

Altı sunumun bulunduğu özel klasörü ve 42 sayfalık API dersini aşağıdaki değişkenlere ver. Testler geçici SQLite kullanır. İkinci koşuda yerel Ollama hizmeti çalışmalıdır.

~~~sh
export LORN_ALPHA11_COURSES="/dersler"
export LORN_COURSE_PDF="/dersler/03_Hafta_Yapay_Zeka_APIleri_ile_Uygulama_Gelistirme.pptx.pdf"
LORN_NOTEBOOK_AI=0 npm test -- --maxWorkers=2 --minWorkers=1 --testTimeout=30000
LORN_NOTEBOOK_AI=1 npm test -- tests/notebook-alpha11.test.ts tests/faz6-notebook-rag.test.ts tests/notebook-model-fallback.test.ts tests/sources-v3.test.ts --maxWorkers=1 --minWorkers=1 --testTimeout=60000
npm run build
LORN_NOTEBOOK_AI=0 npm run test:e2e -- tests/e2e/alpha10.spec.ts tests/e2e/alpha11.spec.ts
~~~

İki bağımsız eğitmenle üç dersten 30 soru ve 30 iddia değerlendirmesi, görülmemiş belgeler ve bir hafta sonra hatırlama ölçümü açık kaldı. Genel ürün için 9,5/10 puanı doğrulanmış değildir.

