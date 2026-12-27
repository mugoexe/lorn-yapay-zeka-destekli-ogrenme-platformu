[**V2 yenilikleri ve çalıştırma**](./V2.md)

<div align="center">

### T.C. BARTIN ÜNİVERSİTESİ
#### BARTIN MESLEK YÜKSEKOKULU • ELEKTRONİK VE OTOMASYON BÖLÜMÜ

---

# LORN V2 `2.3.0`
### Yapay Zekâ Destekli Açık Kaynak Öğrenme ve Kaynak Sentez Platformu

*Quizlet Aktif Öğrenme Ekosistemi ile Google NotebookLM Kaynak Temelli Sentez Stüdyosunu Tek Çatı Altında Birleştiren, Yerel LLM (Ollama) & BYOK Destekli, Kurulabilir Açık Kaynak Eğitim Platformu*

[![GitHub Repo](https://img.shields.io/badge/GitHub-mugoexe%2Florn--yapay--zeka--destekli--ogrenme--platformu-4255FF?style=for-the-badge&logo=github)](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu)
[![Sürüm](https://img.shields.io/badge/S%C3%BCr%C3%BCm-v2.3.0-38BDF8?style=for-the-badge)](#3-lorn-v20-acik-kaynak-ekosistem-yenilikleri)
[![Lisans](https://img.shields.io/badge/Lisans-MIT-18AE79?style=for-the-badge)](../../LICENSE)
[![Proje Makalesi](https://img.shields.io/badge/Dok%C3%BCman-PROJE__MAKALESI.md-18AE79?style=for-the-badge)](../../PROJE_MAKALESI.md)
[![Yol Haritası](https://img.shields.io/badge/Yol%20Haritas%C4%B1-ROADMAP.md-F59E0B?style=for-the-badge)](../../ROADMAP.md)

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
| **Temel Proje Makalesi** | [`PROJE_MAKALESI.md`](../../PROJE_MAKALESI.md) |
| **Geliştirme Yol Haritası** | [`ROADMAP.md`](../../ROADMAP.md) |

---

## 2. Proje Vizyonu ve Kısa Özet

**LORN**, öğrencilerin ve eğitmenlerin yüzlerce sayfalık PDF ders notlarını, akademik makaleleri ve çalışma kaynaklarını **anlama**, **sentezleme** ve **kalıcı hafızaya aktarma** süreçlerini uçtan uca birleştiren bütünleşik bir öğrenme platformudur.

Platform iki güçlü paradigmayı tek bir modern arayüzde sentezler:
1. **Google NotebookLM Tarzı Kaynak Temelli PDF Stüdyosu (Anlama & Sentez):** Çoklu PDF ve belge yükleme, aktif kaynak seçimi, satır içi kaynak atıflı (`[1]`, `[2]`) halüsinasyonsuz ders özeti çıkarma, kaynaklarla sohbet (RAG) ve sağ paneldeki **Studio** üzerinden tek tıkla içerik üretimi (*Bilgi Kartları, Test, Sesli Özet, Zihin Haritası, Slayt Sunusu, Raporlar, İnfografik*).
2. **Quizlet Tarzı Aktif Hatırlama ve Aralıklı Tekrar Ekosistemi (Pekiştirme & Kalıcılık):** Kişisel kütüphane, klasör ve sınıf organizasyonu, sesli telaffuz destekli bilgi kartları (*Flashcards*), **SM-2 Aralıklı Tekrar** derecelendirmesi (*Tekrar Et, Zor, İyi, Kolay*), adaptif *Öğren (Learn)* modu, oyunlaştırılmış *Eşleştir (Match) / Bloklar (Blocks) / Blast* modları ve özelleştirilebilir/yazdırılabilir *Test* motoru (*Doğru/Yanlış, Çoktan Seçmeli, Eşleştirme, Yazılı*).

---

## 2.1. LORN v2.0 Açık Kaynak Ekosistem Yenilikleri

> **Güvenli Sürüm Kontrol Noktası:** İlk kararlı sürüm `v1.0.0-stable` etiketi ve `backup/v1-stable` dalı altında korunmaktadır.

- **Çoklu Yapay Zekâ Sağlayıcısı, Şifreli BYOK & %100 Çevrimdışı Ollama (`/settings`):** Kullanıcılar sistem varsayılanına ek olarak kendi **Google Gemini API** anahtarlarını, **OpenAI / Groq / OpenRouter / LM Studio** uç noktalarını veya bilgisayarlarında çalışan **yerel Ollama** (`llama3.2`, `qwen2.5`, `gemma2`) modellerini AES-256-GCM şifreli kasayla bağlayıp canlı bağlantı testi yapabilir.
- **YouTube Ders Videosu Transkripti ve Web Makalesi Kaynak Sentezi:** 3 sütunlu Not Defteri Stüdyosuna PDF/MD/TXT belgelerinin yanı sıra doğrudan **YouTube video bağlantısı** (zaman damgalı `[MM:SS]` altyazı çekimi + manuel transkript desteği) ve SSRF korumalı **Web makalesi** eklenebilir; tümü `[1]`, `[2]` kaynak atıflarıyla özetlenir ve Studio çıktılarına dönüşür.
- **Anki (`.txt`) ve Quizlet Çift Yönlü Deste Taşınabilirliği:** Her çalışma seti resmi Anki yönergeleriyle (`#separator:tab`, `#deck:...`, `#tags:LORN`), CSV, Quizlet TSV panosu veya `.lorn.json` olarak dışa aktarılabilir; Anki ve CSV desteleri tek adımda LORN'a içe aktarılır.
- **12 Haftalık (84 Gün) Çalışma Isı Haritası & SM-2 Hafıza Olgunluğu:** Kütüphane ve ana ekranda GitHub tarzı 84 günlük aktivite ızgarası ile kartların **Öğreniliyor (<3 gün)**, **Genç (3–20 gün)** ve **Kalıcı (21+ gün)** hafıza dağılım çubuğu yer alır.
- **Kurulabilir PWA, Anında Otomatik Güncelleme & Electron Masaüstü Kabuğu:** Web App Manifest + Service Worker ile tek tıkla telefona/masaüstüne uygulama olarak kurulur; yeni sürüm yayınlandığında *"Yeni LORN Güncellemesi Hazır — Güncelle"* bildirimiyle kesintisiz güncellenir; `desktop/main.cjs` üzerinden izole yerel SQLite veritabanıyla bağımsız masaüstü uygulaması (`npm run desktop:start`) olarak çalışır.

---

## 3. Klasör Hiyerarşisi

```text
lorn-yapay-zeka-destekli-ogrenme-platformu/
├── README.md                         # Proje kapak sayfası, künye, klasör ağacı ve aşama takibi
├── LICENSE                           # MIT Açık Kaynak Yazılım Lisansı
├── CONTRIBUTING.md                   # Açık kaynak katkı ve geliştirici rehberi
├── desktop/
│   └── main.cjs                      # Electron masaüstü uygulama kabuğu (izole userData/lorn-v2.db)
├── public/
│   ├── sw.js                         # Çevrimdışı önbellek ve anında oto-güncelleme Service Worker'ı
│   └── icons/lorn-icon.svg           # PWA ve masaüstü vektörel uygulama ikonu
├── PROJE_MAKALESI.md                 # Problem tanımı, çözüm mimarisi, hedef kitle ve kazanımlar makalesi
├── ROADMAP.md                        # Sabit teknoloji sürümleri, 4 ilke matrisi ve aktif faz takip merkezi
├── .cursorignore                     # Bağlam şişmesini önleyen AI indeksleme filtresi
├── .gitignore                        # Güvenlik, ortam değişkenleri ve derleme çıktıları filtresi
├── .cursor/
│   └── rules/                        # Glob tabanlı AI mühendislik kuralları
│       ├── README.md                 # 4 temel ilke ve token tasarrufu rehberi
│       ├── 00-project-core.mdc       # Her zaman aktif çekirdek kurallar ve tek faz disiplini
│       ├── 01-security.mdc           # (i) Güvenlik kuralları
│       ├── 02-performance.mdc        # (ii) Performans ve Hız kuralları
│       ├── 03-user-experience.mdc    # (iii) Kullanıcı Deneyimi (UX) kuralları
│       ├── 04-frontend-design.mdc    # (iv) Front-End Tasarım Kalitesi kuralları
│       ├── 05-ai-and-rag.mdc         # Kaynak atıflı RAG ve Studio Zod şema kuralları
│       └── 06-token-budget.mdc       # Bağlam penceresi ve token bütçesi disiplini
├── docs/                             # Teknik mimari, kalite denetimi ve canlı dağıtım dokümanları
│   ├── ARCHITECTURE_OVERVIEW.md      # Katmanlı sistem mimarisi ve RAG + SM-2 entegrasyon özeti
│   ├── UI_UX_DESIGN_SPEC.md          # Koyu tema tasarım tokenları ve ekran spesifikasyonları
│   ├── TEST_VE_KALITE_RAPORU.md      # Faz 9 birim, E2E, güvenlik, WCAG 2.2 AA ve performans raporu
│   └── CANLI_DAGITIM_REHBERI.md      # Faz 10 PostgreSQL 16, Docker/Podman ve Caddy SSL kurulum rehberi
├── deploy/                           # Üretim sunucusu ters vekil, CI ve konteyner başlangıç betikleri
│   ├── Caddyfile                     # Otomatik Let's Encrypt SSL/HTTPS ve güvenlik başlıkları
│   ├── docker-entrypoint.sh          # PostgreSQL 16 şema senkronizasyonu ve standalone başlatıcı
│   └── github-actions-ci.yml         # GitHub Actions CI iş akışı şablonu (.github/workflows/ci.yml)
├── Dockerfile                        # Çok aşamalı, non-root (USER nextjs) Node 22 Alpine imajı
├── docker-compose.prod.yml           # PostgreSQL 16 + Next.js Standalone + Caddy SSL üretim yığını
├── phases/                           # Token-dostu modüler TODO faz dosyaları (10 Faz)
│   ├── README.md                     # Fazlar dizin indeksi
│   ├── faz-1.md                      # Faz 1: Altyapı, Prisma şeması ve koyu tema uygulama kabuğu
│   ├── faz-2.md                      # Faz 2: Auth/RBAC ve Kütüphane / Klasör / Bilgi Kartı Seti CRUD
│   ├── faz-3.md                      # Faz 3: Bilgi kartları, TTS sesli telaffuz, SM-2 ve Learn modu
│   ├── faz-4.md                      # Faz 4: Özelleştirilebilir Test motoru ve Testi Yazdır (Print test)
│   ├── faz-5.md                      # Faz 5: Oyunlaştırma modları (Match, Blocks, Blast) ve liderlik
│   ├── faz-6.md                      # Faz 6: Çoklu PDF yükleme ve satır içi atıflı RAG Not Defteri
│   ├── faz-7.md                      # Faz 7: Studio (PDF'ten tek tıkla Kart, Test, Zihin Haritası, Sesli Özet)
│   ├── faz-8.md                      # Faz 8: Sınıflar, Çalışma Grupları, Paylaşım, Bildirimler ve Admin/KVKK
│   ├── faz-9.md                      # Faz 9: Fonksiyonel testler, uç durum denemeleri ve WCAG/performans
│   └── faz-10.md                     # Faz 10: Production build, veritabanı göçü ve SSL canlı dağıtım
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
| **Proje Makalesi** | Problem tanımı, çözüm mimarisi, hedef kitle, kazanımlar ve karşılaştırmalı analiz | [`PROJE_MAKALESI.md`](../../PROJE_MAKALESI.md) |
| **Ana Yol Haritası** | Sabit teknoloji sürümleri, 4 temel ilke matrisi ve aktif faz takip tablosu | [`ROADMAP.md`](../../ROADMAP.md) |
| **Faz Görev Dosyaları** | Token-dostu modüler TODO faz dosyaları (`faz-1.md` .. `faz-10.md`) | [`phases/README.md`](../../phases/README.md) |
| **AI Mühendislik Kuralları** | Güvenlik, performans, UX ve front-end kalitesini koruyan `.mdc` kuralları | [`.cursor/rules/README.md`](../../.cursor/rules/README.md) |
| **Sistem Mimarisi Özeti** | Katmanlı yazılım mimarisi, RAG belge işleme hattı ve SM-2 motoru diyagramı | [`docs/ARCHITECTURE_OVERVIEW.md`](../../docs/ARCHITECTURE_OVERVIEW.md) |
| **UI/UX Tasarım Rehberi** | Koyu tema renk tokenları, kütüphane, bilgi kartı, test ve 3 sütunlu stüdyo düzeni | [`docs/UI_UX_DESIGN_SPEC.md`](../../docs/UI_UX_DESIGN_SPEC.md) |
| **Test ve Kalite Raporu** | Vitest uç durum, Playwright E2E, `npm audit`, WCAG 2.2 AA ve JS bütçesi denetimi | [`docs/TEST_VE_KALITE_RAPORU.md`](../../docs/TEST_VE_KALITE_RAPORU.md) |
| **Canlı Dağıtım ve SSL Rehberi** | PostgreSQL 16 göçü, Docker/Podman + Caddy otomatik SSL kurulumu ve duman testi | [`docs/CANLI_DAGITIM_REHBERI.md`](../../docs/CANLI_DAGITIM_REHBERI.md) |

---

## 5. Yerel Kurulum, Test ve Canlı Sunucu Dağıtımı

```bash
# 1. Yerel Geliştirme Ortamı (SQLite sıfır bağımlılıklı mod)
cp -n .env.example .env
npm install
touch prisma/v2.db
npx prisma migrate deploy
npm run db:seed
npm run dev

# 2. Kalite Kapıları ve Uçtan Uca Doğrulama
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e

# 3. Canlı Sunucu Dağıtımı (PostgreSQL 16 + Next.js Standalone + Caddy Otomatik SSL)
cp .env.production.example .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
LORN_SMOKE_URL="https://lorn.ornekalanadi.edu.tr" npm run smoke:verify
```

---

## 6. Proje Geliştirme Aşamaları Takip Çizelgesi (A–F)

Proje, Bartın MYO Elektronik ve Otomasyon Bölümü **Proje Geliştirme Aşamaları ve Onay Çizelgesi** doğrultusunda adım adım ve sırasıyla tamamlanmıştır:

| Kod | Aşama Tanımı | Durum | İlgili Çıktı / Referans |
| :---: | :--- | :---: | :--- |
| **A** | Proje dosyası, kapak sayfası, klasör hiyerarşisi ve GitHub bağlantıları | ✅ Tamamlandı | [`README.md`](./README.md), [`docs/`](../../docs/) |
| **B** | Proje kapsam makalesi (`PROJE_MAKALESI.md`) | ✅ Tamamlandı | [`PROJE_MAKALESI.md`](../../PROJE_MAKALESI.md) |
| **C** | Token-dostu Yol Haritası (`faz-1.md`..`faz-10.md`), teknoloji sürümleri ve AI kuralları | ✅ Tamamlandı | [`ROADMAP.md`](../../ROADMAP.md), [`phases/`](../../phases/), [`.cursor/rules/`](../../.cursor/rules/) |
| **D** | Fazların sırayla kodlanması, yerel çalıştırma, fonksiyonel ve uç durum testleri | ✅ Tamamlandı | [`src/`](../../src/), [`tests/`](../../tests/), [`docs/TEST_VE_KALITE_RAPORU.md`](../../docs/TEST_VE_KALITE_RAPORU.md) |
| **E** | Üretim (Production) derlemesi, `.env.production.example` ve PostgreSQL 16 geçişi | ✅ Tamamlandı | [`next.config.mjs`](../../next.config.mjs), [`prisma/schema.postgresql.prisma`](../../prisma/schema.postgresql.prisma) |
| **F** | Konteyner, otomatik SSL (`Caddyfile`), duman testi ve canlı sunucu dağıtım paketi | ✅ Tamamlandı | [`Dockerfile`](../../Dockerfile), [`docker-compose.prod.yml`](../../docker-compose.prod.yml), [`docs/CANLI_DAGITIM_REHBERI.md`](../../docs/CANLI_DAGITIM_REHBERI.md) |

---

<div align="center">
  <sub>© 2026 Muharrem Ünal • Bartın Üniversitesi Bartın MYO Elektronik ve Otomasyon Bölümü • GitHub: <a href="https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu">mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu</a></sub>
</div>
