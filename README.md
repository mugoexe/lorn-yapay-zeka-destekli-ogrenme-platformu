<div align="center">

### T.C. BARTIN ÜNİVERSİTESİ
#### BARTIN MESLEK YÜKSEKOKULU • ELEKTRONİK VE OTOMASYON BÖLÜMÜ

---

# LORN
### Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu

*Quizlet Aktif Öğrenme Ekosistemi ile Google NotebookLM Kaynak Temelli PDF Sentez Stüdyosunu Tek Çatı Altında Birleştiren Yeni Nesil Eğitim Teknolojisi Platformu*

[![GitHub Repo](https://img.shields.io/badge/GitHub-mugoexe%2Florn--yapay--zeka--destekli--ogrenme--platformu-4255FF?style=for-the-badge&logo=github)](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu)
[![Proje Makalesi](https://img.shields.io/badge/Dok%C3%BCman-PROJE__MAKALESI.md-18AE79?style=for-the-badge)](./PROJE_MAKALESI.md)

</div>

---

## 1. Proje Künyesi (Kapak Bilgileri)

| Alan | Bilgi |
| :--- | :--- |
| **Proje Adı** | **LORN** — Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu |
| **Kurum / Birim** | Bartın Üniversitesi — Bartın Meslek Yüksekokulu |
| **Bölüm** | Elektronik ve Otomasyon Bölümü |
| **Öğrenci Adı Soyadı** | Muharrem Ünal |
| **Danışman Öğretim Elemanı** | Öğr. Gör. Celal DEMİR |
| **Resmî GitHub Deposu** | [https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu) |
| **Temel Proje Makalesi** | [`PROJE_MAKALESI.md`](./PROJE_MAKALESI.md) |

---

## 2. Proje Vizyonu ve Kısa Özet

**LORN**, öğrencilerin ve eğitmenlerin yüzlerce sayfalık PDF ders notlarını, akademik makaleleri ve çalışma kaynaklarını **anlama**, **sentezleme** ve **kalıcı hafızaya aktarma** süreçlerini uçtan uca birleştiren bütünleşik bir öğrenme platformudur.

Platform iki güçlü paradigmayı tek bir modern arayüzde sentezler:
1. **Google NotebookLM Tarzı Kaynak Temelli PDF Stüdyosu (Anlama & Sentez):** Çoklu PDF ve belge yükleme, aktif kaynak seçimi, satır içi kaynak atıflı (`[1]`, `[2]`) halüsinasyonsuz ders özeti çıkarma, kaynaklarla sohbet (RAG) ve sağ paneldeki **Studio** üzerinden tek tıkla içerik üretimi (*Bilgi Kartları, Test, Sesli Özet, Zihin Haritası, Slayt Sunusu, Raporlar, İnfografik*).
2. **Quizlet Tarzı Aktif Hatırlama ve Aralıklı Tekrar Ekosistemi (Pekiştirme & Kalıcılık):** Kişisel kütüphane, klasör ve sınıf organizasyonu, sesli telaffuz destekli bilgi kartları (*Flashcards*), **SM-2 Aralıklı Tekrar** derecelendirmesi (*Tekrar Et, Zor, İyi, Kolay*), adaptif *Öğren (Learn)* modu, oyunlaştırılmış *Eşleştir (Match) / Bloklar (Blocks) / Blast* modları ve özelleştirilebilir/yazdırılabilir *Test* motoru (*Doğru/Yanlış, Çoktan Seçmeli, Eşleştirme, Yazılı*).

---

## 3. Klasör Hiyerarşisi

```text
lorn-yapay-zeka-destekli-ogrenme-platformu/
├── README.md                         # Proje kapak sayfası, künye, klasör ağacı ve aşama takibi
├── PROJE_MAKALESI.md                 # Problem tanımı, çözüm mimarisi, hedef kitle ve kazanımlar makalesi
├── .gitignore                        # Güvenlik, ortam değişkenleri ve derleme çıktıları filtresi
├── .cursor/
│   └── rules/                        # AI kodlama kuralları (Güvenlik, Performans, UX, Front-End)
│       └── README.md
├── docs/                             # Teknik mimari ve arayüz tasarım dokümantasyonu
│   ├── ARCHITECTURE_OVERVIEW.md      # Katmanlı sistem mimarisi ve RAG + SM-2 entegrasyon özeti
│   └── UI_UX_DESIGN_SPEC.md          # Koyu tema tasarım tokenları ve ekran spesifikasyonları
├── phases/                           # Token-dostu faz bazlı yol haritası dosyaları (faz-1.md, faz-2.md...)
│   └── README.md
├── prisma/                           # Veritabanı şeması ve göç (migration) yönetimi dizini
├── src/                              # Uygulama kaynak kodları ana dizini
│   ├── app/                          # Sayfa rotaları, API uç noktaları ve yerleşimler
│   ├── components/                   # Yeniden kullanılabilir arayüz bileşenleri
│   ├── features/                     # Modüler özellikler (library, flashcards, test-engine, notebook-studio, games)
│   ├── lib/                          # Çekirdek algoritmalar (SM-2, şema doğrulamaları, yardımcılar)
│   └── server/                       # Veritabanı, kimlik doğrulama, PDF ayrıştırma ve RAG servis katmanı
└── tests/                            # Birim (Unit), entegrasyon ve uçtan uca (E2E) testleri
```

---

## 4. Dokümantasyon Yapısı ve Hızlı Bağlantılar

| Doküman | Açıklama | Bağlantı |
| :--- | :--- | :--- |
| **Proje Makalesi** | Problem tanımı, çözüm mimarisi, hedef kitle, kazanımlar ve karşılaştırmalı analiz | [`PROJE_MAKALESI.md`](./PROJE_MAKALESI.md) |
| **Sistem Mimarisi Özeti** | Katmanlı yazılım mimarisi, RAG belge işleme hattı ve SM-2 motoru diyagramı | [`docs/ARCHITECTURE_OVERVIEW.md`](./docs/ARCHITECTURE_OVERVIEW.md) |
| **UI/UX Tasarım Rehberi** | Koyu tema renk tokenları, kütüphane, bilgi kartı, test ve 3 sütunlu stüdyo düzeni | [`docs/UI_UX_DESIGN_SPEC.md`](./docs/UI_UX_DESIGN_SPEC.md) |
| **Fazlar (Yol Haritası)** | Token-dostu faz bazlı geliştirme görev dosyaları dizini | [`phases/README.md`](./phases/README.md) |
| **AI Mühendislik Kuralları** | Güvenlik, performans, UX ve front-end kalitesini koruyan kural dizini | [`.cursor/rules/README.md`](./.cursor/rules/README.md) |

---

## 5. Proje Geliştirme Aşamaları Takip Çizelgesi (A–F)

Proje, Bartın MYO Elektronik ve Otomasyon Bölümü **Proje Geliştirme Aşamaları ve Onay Çizelgesi** doğrultusunda adım adım ve sırasıyla yürütülmektedir:

| Kod | Aşama Tanımı | Durum | İlgili Çıktı / Referans |
| :---: | :--- | :---: | :--- |
| **A** | Proje dosyası, kapak sayfası, klasör hiyerarşisi ve GitHub bağlantıları | ✅ Hazır | [`README.md`](./README.md), [`docs/`](./docs/) |
| **B** | Proje kapsam makalesi (`PROJE_MAKALESI.md`) | ✅ Hazır | [`PROJE_MAKALESI.md`](./PROJE_MAKALESI.md) |
| **C** | Token-dostu Yol Haritası (`faz-1.md` vb.), teknoloji sürümleri ve AI kuralları | ⏳ Sıradaki Adım | [`phases/`](./phases/), [`.cursor/rules/`](./.cursor/rules/) |
| **D** | Fazların sırayla ayrı sohbetlerde kodlanması ve yerel testler | ⬜ Bekliyor | [`src/`](./src/), [`tests/`](./tests/) |
| **E** | Üretim (Production) derlemesi, `.env` ve veritabanı geçiş hazırlığı | ⬜ Bekliyor | Üretim yapılandırması |
| **F** | Canlı sunucu kurulumu, SSL ve alan adı yönlendirmesi | ⬜ Bekliyor | Canlı dağıtım |

---

<div align="center">
  <sub>© 2026 Muharrem Ünal • Bartın Üniversitesi Bartın MYO Elektronik ve Otomasyon Bölümü • GitHub: <a href="https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu">mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu</a></sub>
</div>
