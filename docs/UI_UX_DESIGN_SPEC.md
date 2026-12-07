# LORN — UI/UX Tasarım Spesifikasyonu ve Ekran Rehberi

Bu doküman, **LORN** platformunun referans tasarım dilini, renk paletini, düzen (layout) ergonomisini ve kullanıcı etkileşim akışlarını tanımlar. Tasarım sistemi, uzun süreli ders çalışma seanslarında göz yorgunluğunu en aza indiren **Koyu Uzay Laciverti (Deep Navy Dark Mode)** teması üzerine inşa edilmiştir.

---

## 1. Görsel Tasarım Sistemi (Design Tokens)

| Token / Katman | Renk Kodu (Hex) | Kullanım Alanı |
| :--- | :--- | :--- |
| **Ana Zemin (`bg-primary`)** | `#0A092D` | Uygulama genel arka planı, çalışma ve test ekranları ana tuvali |
| **İkincil Yüzey (`bg-surface`)** | `#1A1D3B` / `#13142B` | Sol kenar çubuğu (Sidebar), Notebook panelleri, üst navigasyon |
| **Kart Yüzeyi (`bg-card`)** | `#2E3856` | Bilgi kartları (Flashcards), test soru kutuları, modal pencereler |
| **Stüdyo Yüzeyi (`bg-studio`)** | `#1E1F24` / `#282A36` | 3 sütunlu PDF Not Defteri & Studio aksiyon kartları |
| **Birincil Vurgu (`accent-primary`)** | `#4255FF` | Ana aksiyon butonları (`Oluştur`, `Testi Başlat`, aktif sekme/toggle) |
| **Başarı / Kolay (`status-easy`)** | `#18AE79` | Doğru cevaplar, aralıklı tekrar `Kolay` geri bildirimi |
| **Uyarı / Tekrar (`status-repeat`)** | `#FF725B` / `#F59E0B` | Yanlış cevaplar, `Tekrar Et` ve `Zor` geri bildirimleri |
| **Birincil Metin (`text-primary`)** | `#F6F7FB` | Ana başlıklar, kart terim/tanım metinleri, özet içeriği |
| **İkincil Metin (`text-muted`)** | `#939BB4` | Alt bilgiler, kaynak etiketleri, sayaçlar ve yardımcı açıklamalar |

---

## 2. Temel Ekran Düzenleri (Referans Ekranlar)

### 2.1 Kütüphanem ve Çalışma Alanı (`Library`)
- **Üst Bar:** Sol menü daraltma butonu, LORN logosu, merkezi global arama çubuğu (*"Soru, kavram veya kaynak ara..."*), hızlı içerik oluşturma (`+`) butonu ve kullanıcı profili.
- **Sol Kenar Çubuğu (Sidebar):**
  - *Genel:* Ana Sayfa, Çalışma Grupları, Oyunlar, Bildirimler.
  - *Kütüphanem:* Bilgi Kartları, Etkinlikler, Sınıflar, Klasörler, Deneme Testleri, Kaynak Defterleri.
  - *Sabitlenenler:* Hızlı erişim klasörleri ve `+ Yeni Klasör` aksiyonu.
- **Ana İçerik Alanı:** Yatay kategori filtre hapları (*Bilgi Kartları, Etkinlikler, Sınıflar, Klasörler, Deneme Testleri, Not Defterleri*), hızlı set oluşturma çağrı şeridi (*CTA Banner*), set içi arama çubuğu ve son çalışılan set kartları.
- **Yüzen Asistan:** Alt merkezde konumlanan **`Ask LORN ✨`** yapay zekâ asistan butonu.

### 2.2 Bilgi Kartları ve Aralıklı Tekrar Ekranı (`Flashcards & Spaced Repetition`)
- **Üst Kontrol Şeridi:** Sol üstte çalışma modu değiştirici açılır menü (*Bilgi Kartları, Öğren, Test, Bloklar, Blast, Eşleştir*), ortada ilerleme sayacı (`0 / N` ve set adı), sağ üstte ayarlar (`⚙`) ve kapat (`✕`) butonları.
- **Merkezi Etkileşimli Kart:** Geniş odak kartı, sağ üst köşede sesli okuma (**TTS 🔊**) butonu, tıklama veya `Space` tuşuyla yumuşak 3B çevirme animasyonu.
- **Aralıklı Tekrar Derecelendirme Çubuğu:** Kartın altında bir sonraki tekrar zamanını şeffaf biçimde gösteren 4'lü kontrol grubu:
  - **Tekrar Et (`Repeat`)** — `≤ 5 dk`
  - **Zor (`Hard`)** — `2 hafta` *(SM-2 katsayısına göre dinamik)*
  - **İyi (`Okay`)** — `2 ay` *(SM-2 katsayısına göre dinamik)*
  - **Kolay (`Easy`)** — `4 ay` *(SM-2 katsayısına göre dinamik)*

### 2.3 Özelleştirilebilir Test Kurulumu ve Sınav Arayüzü (`Test Mode`)
- **Test Yapılandırma Modalı (`Testini Ayarla`):**
  - Soru adedi seçici (`Maksimum N`), cevaplama yönü (*Terim, Tanım, Her İkisi*).
  - Soru türü anahtarları (Toggle): **Doğru/Yanlış**, **Çoktan Seçmeli**, **Eşleştirme**, **Yazılı**.
- **Sınav Çözüm Ekranı:**
  - Sol kenarda gizlenebilir **Soru Listesi (`1..N`)** hızlı gezinti şeridi.
  - Üst barda **`Testi Yazdır` (`Print test`)** PDF/kağıt çıktı butonu.
  - Merkezde sesli okuma destekli soru kartları, 2x2 grid seçenek butonları ve rastgele işaretlemeyi önleyen **`Bilmiyorum` (`Don't know?`)** aksiyonu.

### 2.4 Çok Kaynaklı PDF Not Defteri ve Dönüşüm Stüdyosu (`AI Notebook & Studio`)
Google NotebookLM ergonomisini aktif öğrenme araçlarıyla birleştiren **3 Sütunlu Üretken Stüdyo** yapısı:
1. **Sol Sütun — `Kaynaklar` Paneli:**
   - `+ Kaynak ekle` (PDF, DOCX, TXT, Markdown, Web bağlantısı) ve `+ Not oluştur` butonları.
   - Web/kaynak arama kutusu ve yüklenen PDF dosyalarının listesi.
   - Her kaynağın yanında **aktif bağlam onay kutusu (`Tümünü seç` veya tekil seçim)**.
2. **Orta Sütun — `Atıflı Özet & RAG Sohbet` Paneli:**
   - Seçili PDF kaynaklarından üretilen, **satır içi kaynak referans numaraları (`[1]`, `[2]` vb.)** içeren yapılandırılmış ders özeti ve analiz alanı.
   - Yanıt altında `Notlara kaydet`, `Kopyala` ve değerlendirme butonları.
   - Alt bölümde seçili kaynak sayısını gösteren (`N kaynak`) soru-cevap ve içerik istem çubuğu.
3. **Sağ Sütun — `Studio` Dönüşüm Paneli:**
   - Kaynaklardan tek tıkla öğrenme materyali üreten 2 sütunlu aksiyon ızgarası:
     - **Sesli Özet** & **Slayt Sunusu**
     - **Videolu Özet** & **Zihin Haritası**
     - **Raporlar** & **Bilgi Kartları** *(Quizlet çalışma modlarına doğrudan köprü)*
     - **Test** *(Test motoruna doğrudan köprü)* & **İnfografik**
   - Alt bölümde üretilen çalışma materyallerinin zaman damgalı geçmiş listesi.

