# Faz 4 — Özelleştirilebilir Sınav Motoru (`Test`), `Testi Yazdır` ve Oyunlar (`Match`, `Blocks`, `Blast`)

**Durum:** `⬜ Bekliyor` | **Bağımlılık:** Faz 3

## Hedef
Referans görsellerdeki **`Testini Ayarla` (`Set up your test`)** modalını, 4 soru tipli sınav ve yazdırma ekranını, ayrıca öğrenmeyi oyunlaştıran **`Eşleştir (Match)`**, **`Bloklar (Blocks)`** ve **`Blast`** modlarını eksiksiz hayata geçirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-4.md`
- `src/features/sets/`, `src/lib/sm2.ts`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.3)

## Görevler (TODO)
- [ ] **4.1** `src/features/test-engine/generator.ts` içinde set kartlarından deterministik çeldiricilerle 4 soru tipini (*Doğru/Yanlış*, *Çoktan Seçmeli 2x2*, *Eşleştirme*, *Yazılı*) ve cevap yönünü (*Terim, Tanım, Her İkisi*) üreten sınav motorunu yaz.
- [ ] **4.2** Referans görseldeki **`Testini Ayarla`** kurulum modalını kodla: maksimum soru adedi seçici, cevap yönü açılır menüsü, 4 soru tipi `Switch` anahtarı ve `Testi Başlat` aksiyonu.
- [ ] **4.3** Sınav uygulama ekranını (`/sets/[id]/test`) oluştur: gizlenebilir sol **Soru Gezinti Listesi (`1..N`)**, sesli soru okuma (`🔊`), 2x2 seçenek ızgarası ve rastgele işaretlemeyi önleyen **`Bilmiyorum` (`Don't know?`)** butonu.
- [ ] **4.4** Yazılı (*Written*) sorular için büyük/küçük harf, aksan ve küçük yazım farklarını tolere eden + AI anlamsal eşdeğerlik katmanına bağlanabilen yanıt değerlendiriciyi ve detaylı sınav sonuç karnesini (`TestAttempt` kaydı + yanlışlardan anında çalışma turu başlatma) ekle.
- [ ] **4.5** Üst bardaki **`Testi Yazdır` (`Print test`)** butonu için temiz siyah-beyaz kağıt/PDF çıktısı üreten `@media print` sınav ve cevap anahtarı görünümünü kodla.
- [ ] **4.6** **`Eşleştir (Match)`** modunu (`/sets/[id]/match`) geliştir: karıştırılmış terim ve tanımları kronometreye karşı eşleştirme, yanlış eşleşmede sarsıntı geri bildirimi ve en iyi süre kaydı.
- [ ] **4.7** **`Blast`** (hızlı akan doğru tanımı yakalama refleks oyunu) ve **`Bloklar (Blocks)`** (doğru yazılı/seçmeli yanıtlarla blok yerleştirip satır temizleme bulmaca oyunu) modlarını `next/dynamic` ile tembel yüklemeli olarak geliştir.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [ ] Sınav sonuçları (`TestAttempt`) ve oyun skorları sunucuda Zod şemasıyla doğrulanıyor ve yalnızca yetkili kullanıcı adına kaydediliyor mu?
### (ii) Performans ve Hız Kontrolü
- [ ] Oyun modları (`Blocks`, `Blast`) ana sayfa JS paketini şişirmemek için `next/dynamic` ile ayrıştırılmış ve oyun döngüleri bellek sızıntısı (`requestAnimationFrame` / timer temizliği) bırakmıyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [ ] Sol soru listesinden tıklandığında ilgili soruya yumuşak kaydırma yapılıyor ve ` az 4 karttan küçük` setlerde çeldirici sayısı hatasız uyarlanıyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [ ] `Testini Ayarla` modalı, 2x2 şık kutuları ve `@media print` yazdırılabilir sınav kağıdı mizanpajı görsel standartları tam karşılıyor mu?

## Bitti Tanımı (Definition of Done)
- [ ] 4 soru tipi üretimi, `Bilmiyorum` puanlaması, `Print test` görünümü ve 3 oyun modu birim/fonksiyonel testlerden sıfır hatayla geçiyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-4.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 4.1**'den başla ve Faz 4'ü sırayla tamamla.
