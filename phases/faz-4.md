# Faz 4 — Özelleştirilebilir Akıllı Sınav Motoru (`Test`), Yazılı Değerlendirme ve `Testi Yazdır`

**Durum:** `⬜ Bekliyor` | **Bağımlılık:** Faz 3

## Hedef
Quizlet referans görsellerindeki **`Testini Ayarla` (`Set up your test`)** yapılandırma modalını, 4 soru tipli odaklanmış sınav arayüzünü, anlamsal yazılı yanıt değerlendirmesini ve **`Testi Yazdır` (`Print test`)** kağıt/PDF sınav çıktısını geliştirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-4.md`
- `src/features/sets/`, `src/lib/sm2.ts`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.3)

## Görevler (TODO)
- [ ] **4.1** `src/features/test-engine/generator.ts` içinde set kartlarından akıllı çeldiricilerle 4 soru tipini (*Doğru/Yanlış*, *Çoktan Seçmeli 2x2*, *Eşleştirme*, *Yazılı*) ve cevap yönünü (*Terim, Tanım, Her İkisi*) üreten sınav motorunu yaz.
- [ ] **4.2** Referans görseldeki **`Testini Ayarla`** modalını kodla: maksimum soru adedi seçici (`Questions max N`), cevaplama yönü açılır menüsü, 4 soru tipi `Switch` anahtarı ve `Testi Başlat` aksiyonu.
- [ ] **4.3** Sınav uygulama ekranını (`/sets/[id]/test`) oluştur: gizlenebilir sol **Soru Gezinti Listesi (`1..N`)**, sesli soru okuma (`🔊`), 2x2 şık ızgarası ve rastgele tahminleri önleyen **`Bilmiyorum` (`Don't know?`)** butonu.
- [ ] **4.4** Yazılı (*Written*) sorular için büyük/küçük harf, Türkçe karakter ve küçük yazım farklarını tolere eden + AI anlamsal eşdeğerlik kontrolüne bağlanabilen yanıt değerlendiriciyi geliştir.
- [ ] **4.5** Sınav bitiminde detaylı sonuç karnesini (`TestAttempt` kaydı, soru tipi bazlı başarı yüzdesi, doğru/yanlış karşılaştırması ve yanlışlardan tek tıkla yeni `Learn` turu başlatma) ve Kütüphanem `Deneme Testleri` sekmesini tamamla.
- [ ] **4.6** Üst bardaki **`Testi Yazdır` (`Print test`)** butonu için temiz siyah-beyaz sınav kağıdı ve ayrı cevap anahtarı üreten `@media print` mizanpajını kodla.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [ ] `TestAttempt` kayıtları sunucuda `.strict()` Zod şemasıyla doğrulanıyor ve set erişim yetkisi (IDOR) kontrol ediliyor mu?
### (ii) Performans ve Hız Kontrolü
- [ ] 100+ soruluk sınav üretimi `< 30ms` içinde tamamlanıyor ve soru gezintisinde gereksiz yeniden çizim (*re-render*) önleniyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [ ] Sol soru listesinden tıklandığında ilgili soruya yumuşak kaydırma yapılıyor ve 4 karttan küçük setlerde çeldirici sayısı hatasız uyarlanıyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [ ] `Testini Ayarla` modalı, 2x2 şık kutuları ve `@media print` yazdırılabilir sınav kağıdı mizanpajı görsel standartları tam karşılıyor mu?

## Bitti Tanımı (Definition of Done)
- [ ] 4 soru tipi üretimi, `Bilmiyorum` puanlaması, yazılı cevap kontrolü ve `Print test` görünümü birim/fonksiyonel testlerden sıfır hatayla geçiyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-4.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 4.1**'den başla ve Faz 4'ü sırayla tamamla.
