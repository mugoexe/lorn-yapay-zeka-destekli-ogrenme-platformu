# Faz 7 — Dönüşüm Stüdyosu (`Studio`): PDF'ten Tek Tıkla Kart, Test, Zihin Haritası ve Sesli Özet

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 3, Faz 4, Faz 6

## Hedef
NotebookLM ve Quizlet dünyalarını birleştiren 3 sütunlu ekranın **Sağ Sütununu (`Studio`)** geliştirmek; seçili PDF kaynaklarından tek tıkla 8 farklı öğrenme materyali üretip üretilen kart ve testleri doğrudan SM-2 ve Sınav motorlarına bağlamak.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-7.md`
- `src/server/ai/`, `src/features/notebook-studio/`, `src/features/sets/`, `src/features/test-engine/`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.4 — Sağ Sütun: `Studio`)

## Görevler (TODO)
- [x] **7.1** `src/server/ai/schemas/studio.ts` içinde 8 Studio çıktısının tamamı için `.strict()` Zod JSON doğrulama şemalarını ve versiyonlu sistem istemlerini tanımla.
- [x] **7.2** Not defteri ekranının **Sağ Sütununu (`Studio` Paneli)** referans görsele uygun olarak kodla: üstte aralıklı tekrar tanıtım bandı, 2 sütunlu 8 üretim kutucuğu (*Sesli Özet, Slayt Sunusu, Videolu Özet, Zihin Haritası, Raporlar, Bilgi Kartları, Test, İnfografik*) ve altta üretilen materyal geçmişi listesi.
- [x] **7.3** **Studio → `Bilgi Kartları` Köprüsü:** Seçili PDF kaynaklarından otomatik `StudySet` + `Flashcard` listesi (kaynak sayfa referanslı ipuçlarıyla) üretip tek tıkla Faz 3'teki **SM-2 Bilgi Kartları / Learn** ekranında aç.
- [x] **7.4** **Studio → `Test` Köprüsü:** Seçili PDF kaynaklarından doğrudan 4 soru tipli sınav seti üretip tek tıkla Faz 4'teki **Özelleştirilebilir Sınav / `Testi Yazdır`** ekranına yönlendir.
- [x] **7.5** **Studio → `Zihin Haritası` & `İnfografik`:** Seçili kaynaklardaki ana ve alt kavramlardan Mermaid / etkileşimli SVG hiyerarşik **Zihin Haritası** ile temel metrik/kavram kartlarından oluşan görsel **İnfografik** görünümünü üret (`next/dynamic` ile).
- [x] **7.6** **Studio → `Sesli Özet` & `Videolu Özet`:** Seçili kaynaklardan iki konuşmacılı ders özeti diyalog metni üretip yerleşik **Web Speech API** oynatıcı (oynat/duraklat, hız `1x/1.25x/1.5x`, aktif cümle vurgulu akış ve görsel slayt eşlikli **Videolu Özet** modu) ile sun.
- [x] **7.7** **Studio → `Slayt Sunusu` & `Raporlar`:** Tam ekran klavye kontrollü ders **Slayt Sunusu** görüntüleyicisini ve yapılandırılmış çalışma kılavuzu **Rapor** üreticisini (Markdown/yazdırılabilir çıktı) tamamla.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] Tüm Studio AI çıktıları veritabanına yazılmadan önce `.strict()` Zod şemasından ve `isomorphic-dompurify` temizliğinden geçiyor, kullanıcı günlük üretim kotası denetleniyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Zihin haritası ve slayt görüntüleyicileri `next/dynamic` ile tembel yükleniyor ve üretilen `StudioArtifact` kayıtları geçmişten anında açılıyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] PDF'ten üretilen bilgi kartı seti tek tıkla hiçbir kopyala-yapıştır gerektirmeden SM-2 aralıklı tekrar modunda çalışmaya hazır açılıyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] 3 sütunlu çalışma alanı masaüstünde dengeli oranlarla (`Kaynaklar` | `Özet & Sohbet` | `Studio`) görünüyor, `< 1024px` ekranlarda sekmeli çekmeceye dönüşüyor mu?

## Bitti Tanımı (Definition of Done)
- [x] 8 Studio üretim aracının tamamı seçili PDF kaynaklarıyla uçtan uca çalışıyor, kart ve test köprüleri doğrulanmış ve GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-7.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 7.1**'den başla ve Faz 7'yi sırayla tamamla.
