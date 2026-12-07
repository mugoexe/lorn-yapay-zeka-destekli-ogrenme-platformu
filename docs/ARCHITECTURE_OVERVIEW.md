# LORN — Sistem Mimarisi Genel Bakış

Bu doküman, **LORN (Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu)** sisteminin katmanlı yazılım mimarisini, veri akışını ve çekirdek motorlarını özetler. Ayrıntılı problem tanımı, hedef kitle ve kazanım analizleri için ana dizindeki [`PROJE_MAKALESI.md`](../PROJE_MAKALESI.md) dokümanına bakınız.

---

## 1. Yüksek Seviye Sistem Mimarisi

```mermaid
flowchart TD
    User["Öğrenci / Eğitmen (Web & Mobil Uyumlu PWA)"]

    subgraph Presentation["Sunum ve Etkileşim Katmanı (Front-End)"]
        LibraryUI["Kütüphane, Klasör & Sınıf Yönetimi"]
        NotebookUI["3 Sütunlu AI Not Defteri & Studio"]
        StudyUI["Çalışma Modları (Flashcards, Learn, Oyunlar)"]
        TestUI["Özelleştirilebilir Test & Yazdırılabilir Sınav"]
    end

    subgraph Application["Uygulama ve İş Mantığı Katmanı (Back-End / API)"]
        AuthRBAC["Kimlik Doğrulama, RBAC & Güvenlik Katmanı"]
        DocEngine["PDF / Belge Ayrıştırma & Parçalama (Chunking)"]
        RAGEngine["Kaynak Temelli Sentez & Atıflı RAG Motoru"]
        StudioGen["Studio Dönüştürücü (Kart, Test, Zihin Haritası, Sesli Özet)"]
        SM2Engine["SM-2 Aralıklı Tekrar & Ustalık Algoritması"]
    end

    subgraph DataInfra["Veri, Önbellek ve Dış Servis Katmanı"]
        DB[("İlişkisel Veritabanı + Vektör Arama")]
        Cache[("Önbellek & Hız Sınırlandırma (Rate Limit)")]
        Storage[("Güvenli Dosya / PDF Depolama")]
        LLM["Büyük Dil Modeli (LLM) & Embedding API"]
    end

    User --> Presentation
    Presentation --> AuthRBAC
    AuthRBAC --> DocEngine
    AuthRBAC --> RAGEngine
    AuthRBAC --> StudioGen
    AuthRBAC --> SM2Engine

    DocEngine --> Storage
    DocEngine --> LLM
    DocEngine --> DB
    RAGEngine --> DB
    RAGEngine --> LLM
    RAGEngine --> Cache
    StudioGen --> LLM
    StudioGen --> DB
    SM2Engine --> DB
```

---

## 2. Çekirdek Modül Sorumlulukları

1. **Belge İşleme ve RAG (Retrieval-Augmented Generation) Hattı:**
   - Yüklenen PDF ve ders belgelerinin güvenlik doğrulamasından (MIME/magic-byte ve boyut kontrolü) geçirilmesi.
   - Sayfa ve paragraf bazlı metin ayrıştırma, anlamsal parçalama (*semantic chunking*) ve vektör temsillerinin oluşturulması.
   - Kullanıcının sol panelde seçtiği kaynaklara göre filtrelenmiş vektör araması ve **satır içi kaynak atıflı (`[Kaynak, Sayfa]`)** halüsinasyonsuz yanıt/özet üretimi.

2. **Studio Dönüşüm Köprüsü (Notebook -> Quizlet Köprüsü):**
   - Seçili PDF özetlerinden veya ham kaynak parçalarından yapılandırılmış JSON şeması (Zod doğrulamalı) ile otomatik **Bilgi Kartı Seti**, **Çoklu Tip Sınav**, **Hiyerarşik Zihin Haritası**, **Çalışma Raporu** ve **Sesli Özet Senaryosu** üretimi.

3. **Aktif Öğrenme, Oyunlaştırma ve SM-2 Aralıklı Tekrar Motoru:**
   - Her kart için kullanıcı bazlı *kolaylık katsayısı (`easeFactor`)*, *tekrar aralığı (`interval`)* ve *bir sonraki tekrar tarihi (`nextReviewAt`)* hesaplaması.
   - `Tekrar Et`, `Zor`, `İyi`, `Kolay` geri bildirimlerine göre dinamik tekrar planlaması.
   - *Learn*, *Match*, *Blocks*, *Blast* ve çoklu soru tipli (*Doğru/Yanlış, Çoktan Seçmeli, Eşleştirme, Yazılı*) *Test* motoru.

---

## 3. Dört Temel Mühendislik İlkesi

- **Güvenlik:** Savunma derinliği (Defense-in-Depth), sıkı şema doğrulaması, kaynak sahipliği (IDOR) denetimi, güvenli dosya yükleme, `<source_context>` ile prompt injection izolasyonu ve hız sınırlandırma.
- **Performans ve Hız:** Asenkron belge işleme, önbellekleme, indeksli aralıklı tekrar sorguları, düşük istemci paket boyutu ve iyimser arayüz güncellemeleri.
- **Kullanıcı Deneyimi (UX):** PDF yüklemeden bilgi kartı çalışmaya tek tıkla sürtünmesiz geçiş, tam klavye kısayol desteği, sesli telaffuz (Web Speech API) ve her ekranda yükleniyor/boş/hata durumlarının yönetimi.
- **Front-End Tasarım Kalitesi:** Göz yormayan koyu tema renk hiyerarşisi, duyarlı (responsive) 3 sütunlu stüdyo yerleşimi, akıcı mikro animasyonlar ve erişilebilir (WCAG AA) kontrast oranları.

