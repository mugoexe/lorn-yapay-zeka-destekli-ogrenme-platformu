# Faz 6 — Çok Kaynaklı PDF Yükleme, Belge Ayrıştırma ve Satır İçi Atıflı RAG Not Defteri

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 2

## Hedef
Google NotebookLM referans görselindeki çok kaynaklı çalışma defterini (`AI Notebook`), güvenli PDF metin ayrıştırma/vektörleme hattını, aktif kaynak filtrelemeli ve **satır içi referanslı (`[1]`, `[2]`)** ders özeti + RAG sohbet motorunu geliştirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-6.md`
- `prisma/schema.prisma`
- `.cursor/rules/01-security.mdc`, `02-performance.mdc`, `05-ai-and-rag.mdc`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.4 — Sol ve Orta Sütun)

## Görevler (TODO)
- [x] **6.1** `src/server/ai/provider.ts` içinde sağlayıcı soyutlamalı AI katmanını (`gemini-2.5-flash` + `text-embedding-004` ve API anahtarı yokken çevrimdışı çalışan deterministik yerel analiz/mock sağlayıcısını) ve SHA-256 yanıt önbelleğini kur.
- [x] **6.2** Güvenli belge yükleme servisini (`src/server/documents/ingest.ts`) yaz: `<= 20 MB` boyut sınırı, uzantı + `%PDF-` magic-byte doğrulaması, web kökü dışı UUID dosya saklama ve `unpdf` ile sayfa numaralı metin ayrıştırma.
- [x] **6.3** Sayfa ve paragraf sınırlarını koruyan anlamsal parçalayıcıyı (`chunker.ts`, `~800` karakter, `120` karakter örtüşme) ve vektör benzerlik arama motorunu (`retriever.ts`, yalnızca `isSelected === true` kaynaklarda arama) geliştir.
- [x] **6.4** Not defteri ekranının (`/notebooks/[id]`) **Sol Sütununu (`Kaynaklar`)** kodla: `+ Kaynak ekle` (PDF, TXT/MD, yapıştırılan metin/URL), `+ Not oluştur`, kaynak içi arama ve `Tümünü seç` / tekil kaynak seçim onay kutuları.
- [x] **6.5** **Orta Sütunu (`Atıflı Özet & RAG Sohbet`)** kodla: seçilen PDF'lerden otomatik yapılandırılmış ders özeti üretimi, tıklanabilir **satır içi kaynak atıf rozetleri (`[1]`, `[2]` → kaynak adı, sayfa no ve orijinal metin önizlemesi)** ve `<source_context>` izolasyonlu soru-cevap akışı.
- [x] **6.6** Yanıtların altındaki **`Notlara kaydet`**, `Kopyala`, faydalı/faydasız geri bildirim aksiyonlarını ve alt bardaki aktif kaynak sayacı (`N kaynak`) + istem çubuğunu tamamla.
- [x] **6.7** Uygulama genelindeki yüzen **`Ask LORN ✨`** butonunu aktif sayfaya (set veya not defteri) duyarlı Sokratik öğrenme asistanı çekmecesine bağla.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] Uzantısı `.pdf` yapılmış sahte dosyalar magic-byte kontrolünde reddediliyor ve PDF metinleri `<source_context>` içinde prompt injection'a karşı izole ediliyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Aynı kaynak seçimiyle tekrarlanan özet istekleri SHA-256 önbellekten milisaniyeler içinde dönüyor ve liste sorguları ham `SourceChunk` metinlerini çekmiyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Sol panelde bir kaynağın onay kutusu kaldırıldığında alt bardaki `N kaynak` sayacı anında güncelleniyor ve `[1]` atıf rozetine tıklanınca ilgili PDF sayfası gösteriliyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Sol ve orta sütun tipografisi, madde işaretli ders özeti hiyerarşisi ve kaynak ikonları NotebookLM koyu stüdyo estetiğini birebir yansıtıyor mu?

## Bitti Tanımı (Definition of Done)
- [x] PDF yükleme, magic-byte reddi, seçili kaynak filtreli RAG, satır içi `[1]` sayfa atfı ve `Notlara kaydet` testleri sıfır hatayla geçiyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-6.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 6.1**'den başla ve Faz 6'yı sırayla tamamla.
