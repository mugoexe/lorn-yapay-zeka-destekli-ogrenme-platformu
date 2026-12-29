<div align="center">

### T.C. BARTIN ÜNİVERSİTESİ
#### BARTIN MESLEK YÜKSEKOKULU • ELEKTRONİK VE OTOMASYON BÖLÜMÜ

---

# LORN V3 `3.4.0`
### Yapay Zekâ Destekli Açık Kaynak Öğrenme, Yerel Blok Notları ve Kanıt Doğrulamalı Kaynak Sentez Platformu

*Quizlet Aktif Öğrenme Ekosistemi, Google NotebookLM Kaynak Sentez Stüdyosu ve Notion Tarzı Yerel Blok Çalışma Alanını Tek Masaüstü Uygulamasında Birleştiren Açık Kaynak Eğitim Platformu*

[![GitHub Repo](https://img.shields.io/badge/GitHub-mugoexe%2Florn--yapay--zeka--destekli--ogrenme--platformu-4255FF?style=for-the-badge&logo=github)](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu)
[![Sürüm](https://img.shields.io/badge/S%C3%BCr%C3%BCm-v3.4.0-38BDF8?style=for-the-badge)](./V3.4.0-KURULUM.md)
[![Alfa Raporları](https://img.shields.io/badge/Deney%20Raporlar%C4%B1-Alfa%201..17-A855F7?style=for-the-badge)](./docs/alfa-raporlari/README.md)
[![Lisans](https://img.shields.io/badge/Lisans-MIT-18AE79?style=for-the-badge)](./LICENSE)
[![Proje Makalesi](https://img.shields.io/badge/Dok%C3%BCman-PROJE__MAKALESI.md-18AE79?style=for-the-badge)](./PROJE_MAKALESI.md)
[![Yol Haritası](https://img.shields.io/badge/Yol%20Haritas%C4%B1-ROADMAP.md-F59E0B?style=for-the-badge)](./ROADMAP.md)

</div>

### LORN 3.4.0 indir

[Windows x64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-windows-x64-setup.exe) · [Mac · Apple Silicon](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-macos-arm64.pkg) · [Mac · Intel](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/LORN-3.4.0-macos-x64.pkg) · [Fedora x86-64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/lorn-3.4.0-2.x86_64.rpm) · [Ubuntu amd64](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/lorn_3.4.0-2_amd64.deb)

[Resimli kurulum ve testler](./V3.4.0-KURULUM.md) · [Sürüm notları](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/tag/v3.4.0) · [SHA256SUMS](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.0/SHA256SUMS)

> Windows ve macOS paketlerinde doğrulanmış yayıncı imzası yoktur. Kurulum sırasında sistem uyarısı alabilirsiniz.
>
> **[Resimli kullanım rehberi](./docs/KULLANIM_REHBERI.md)** · İlk dersinizi örnek bir metinle deneyin. Kaynakta yanıtı doğrulayın, üç kart hazırlayın ve günlük tekrar turuna başlayın.
>
> [Kurulum](./docs/KULLANIM_REHBERI.md#kurulum) · [PDF ve Studio](./docs/KULLANIM_REHBERI.md#studio) · [Ollama ayarları](./docs/KULLANIM_REHBERI.md#yapay-zeka) · [Sorun giderme](./docs/KULLANIM_REHBERI.md#yardim)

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
| **Geliştirme Yol Haritası** | [`ROADMAP.md`](./ROADMAP.md) |
| **V3 Alfa Deney Arşivi** | [`docs/alfa-raporlari/README.md`](./docs/alfa-raporlari/README.md) |

---

## 2. Proje Vizyonu ve Kısa Özet

**LORN**, öğrencilerin ve eğitmenlerin yüzlerce sayfalık PDF ders notlarını, taranmış belgeleri, akademik makaleleri ve çalışma kaynaklarını **anlama**, **kanıtlarıyla doğrulama**, **sentezleme** ve **kalıcı hafızaya aktarma** süreçlerini uçtan uca birleştiren bütünleşik bir öğrenme platformudur.

Platform iki güçlü paradigmayı tek bir modern arayüzde sentezler:
1. **Google NotebookLM Tarzı Kanıt Doğrulamalı PDF & RAG Stüdyosu (Anlama & Sentez):** Çoklu PDF, YouTube transkripti ve web makalesi yükleme, aktif kaynak seçimi, fiziksel PDF sayfası üzerinde **sarı cümle vurgulu** satır içi atıflar (`[1]`, `[2]`), halüsinasyon ve olumsuzluk denetimli hibrit RAG, tablo/grafik okuma, kişisel öğretmen ve sağ paneldeki **Studio** üzerinden tek tıkla içerik üretimi (*Onaylı Bilgi Kartları, Gerekçeli & Karma Sınav, Türkçe MP3 Podcast / Sesli Özet, Kavram İlişkili Zihin Haritası, Slayt Sunusu, Raporlar, İnfografik*).
2. **Quizlet Tarzı Aktif Hatırlama, Yanlış Defteri ve Aralıklı Tekrar Ekosistemi (Pekiştirme & Kalıcılık):** Kişisel kütüphane, klasör ve sınıf/grup organizasyonu, sesli telaffuz destekli bilgi kartları (*Flashcards*), **SM-2 Aralıklı Tekrar** derecelendirmesi, sunucu güvenceli sınav oturumu (`ExamSession`), **Yanlış Defteri** (`Mistake`), **48–96 saat gecikmeli hatırlama kontrolü** (`Recheck`), [`/today`](http://127.0.0.1:3300/today) günlük çalışma turu ve oyunlaştırılmış *Eşleştir (Match) / Bloklar (Blocks) / Blast* modları.

---

## 2.1. LORN v3.4.0 Yerel Not Çalışma Alanı, Masaüstü Uygulaması & Kanıt Doğrulamalı RAG

> **Sürüm Geçmişi:** Önceki kararlı sürümler Git geçmişinde `v1.0.0-stable` (`backup/v1-stable`), `v2.0.0` ve `v2.1.0` etiketleriyle korunmaktadır. V3 geliştirme süreci boyunca yürütülen 17 deneysel iterasyonun tamamı [`docs/alfa-raporlari/`](./docs/alfa-raporlari/README.md) altında belgelenmiştir.

- **Notion Tarzı Yerel Blok Notları, LaTeX, Mermaid, Çizim Tahtası & Kanban (`/notes`):** Alt sayfalı sayfa hiyerarşisi, `/` komutlu ve `⋮⋮` sürükle-bırak destekli blok editörü, 4 renkli fosforlu kalem balon menüsü, `Ctrl+V` yerel ekran görüntüsü yapıştırma, çevrimdışı W3C MathML ($\LaTeX$) formül ve Mermaid SVG akış diyagramı blokları, serbest çizim beyaz tahtası, Kanban/Tablo çalışma veritabanı, `[[Çift Yönlü Sayfa Bağlantıları]]` (*Backlinks*), sağ kenar İçindekiler dizini, Kaynak Defteri içi **Yan Yana Not Tut (Split-View)** çekmecesi ve nottan tek tıkla gömülü Bilgi Kartı Seti üretimi.
- **[Linux masaüstü ve yedekleme](./V3.3.0-TAURI.md)** · Tauri 2 ve WebKitGTK 4.1 ile Linux x64 için bağımsız kurulum paketi oluşturabilirsiniz. Masaüstü yöneticisi veritabanını yedekleyebilir ve geri yüklemeyi planlayabilir. Notlar yazarken yerel taslak olarak korunur.
- **[Yerel Ollama bağlantısı](./V3.2.0-OLLAMA-TEST.md)** · Masaüstü uygulaması 11439 ve 11434 portlarını tarar. Bağlantı testi formdaki modeli ve servis adresini tercihleri kaydetmeden dener.

- **Yerel-Öncelikli Hibrit RAG, Kanıt Denetimi & Canlı İptal (`Alfa 4–17`):** Türkçe ek/eş anlamlı farkındalıklı BM25 + karakter benzerliği + `EmbeddingGemma` yeniden sıralama ile önce yerel arama ve hesap araçları çalışır; gerektiğinde yerel `Qwen 2.5 7B` (veya kullanıcının BYOK sağlayıcısı) devreye girer. Yanıtlarda sayı, birim, tarih, yer, koşul ve olumsuzluk (*"yer almalıdır"* vs. *"yer almamalıdır"*) denetlenir; kanıt yoksa sistem atıfsız çekimser kalır, belgeler arası çelişkileri ayrı kanıtlarla gösterir. Uzun sorgularda canlı kanıt önizlemesi ve **Durdur** düğmesi bulunur.
- **Fiziksel PDF Sayfa Vurgusu, Tesseract OCR, Grafik & Tablo Hesap Motoru:** Atıf numarasına tıklandığında Poppler sözcük koordinatlarıyla PDF sayfası üzerinde ilgili cümle vurgulanarak açılır. Metin katmanı boş taranmış sayfalar Türkçe/İngilizce **Tesseract OCR** ile okunur; OpenCV/NumPy tabanlı grafik okuyucu sütun/çizgi/pasta grafikleri eksen ölçeğinden çözümler. Tablo ve takip sorularında oran, fark, ranj, ağırlıklı ortalama, Z-puanı ve birim maliyet sunucuda deterministik hesaplanır.
- **5 Özet Modu, Kişisel Öğretmen ve Alıntıyla Çalışma:** *Kısa, Detaylı, Akademik, Sınava Hazırlık* ve çoklu PDF'ler arası ortak ilkeleri bağlayan *Bağlantılı Ders* özetlerine ek olarak konu/biçim kısıtlı özetleme desteklenir. Seçilen bir alıntı üzerinden öğrencinin açık hatalarına duyarlı (*Temel / Sınav / İleri*) öğretmen desteği alınabilir; *"Bu alıntıyla çalış · 3 soru"* ve *"Bu yanlışla çalış"* ile anında mini alıştırma başlatılır.
- **Gerekçeli & Karma Studio Sınavı, Taslak Onayı ve Türkçe MP3 Podcast:** Studio kartları kaynak kapsamı (`coverage`) ve sayfa kanıtı doğrulanarak seçmeli onaylanır. Studio sınavı şık bazlı gerekçeler, karşılaştırma, hata bulma, kısa cevap, çoklu seçim ve boşluk doldurma soruları üretir; belirsiz yanıtta puan kırmadan netleştirme ister ve yanlışı tek tıkla SM-2 tekrar planına bağlar. **Sesli Özet**, yerel Türkçe **Piper TTS** + FFmpeg ile teknik kısaltmaları Türkçe telaffuzla açarak indirilebilir **MP3 podcast** üretir.
- **Sunucu Sınavı, Yanlış Defteri, 48–96 Saat Gecikmeli Kontrol & `/today` Turu:** Oturum açmış öğrencinin sınavı sunucuda 24 saat geçerli üretilir (`ExamSession`). Yanlış veya *"Bilmiyorum"* yanıtları `Mistake` tablosuna işlenir ve **48–96 saat** sonrası için yardımsız `Recheck` kontrolü planlar. `/today` ekranı zamanı gelen SM-2 kartları ile açık hataları `2:1` oranında harmanlar. Ders sınıfı kurma yetkisi eğitmen/yöneticilere, çalışma grubu kurma yetkisi ise tüm öğrencilere ayrıştırılmıştır ([`YETKILER.md`](./docs/alfa-raporlari/YETKILER.md)).

### LORN v2.x Ekosistem Özellikleri (Korunan Yetenekler)

- **Çoklu Yapay Zekâ Sağlayıcısı, AES-256-GCM BYOK & Çevrimdışı Ollama (`/settings`):** Google Gemini, OpenAI / Groq / OpenRouter / LM Studio ve yerel Ollama desteği.
- **YouTube Transkripti, Web Makalesi & Anki / Quizlet Deste Taşınabilirliği:** Zaman damgalı `[MM:SS]` YouTube altyazıları, SSRF korumalı web makalesi ekleme; Anki (`.txt`), CSV, Quizlet TSV ve `.lorn.json` çift yönlü aktarım.
- **84 Günlük Çalışma Isı Haritası, `/progress` Gelişim Paneli, PWA & Tauri Masaüstü Kabuğu:** XP, seviye, 4 rozet ve AI çalışma koçu (`/progress`); çevrimdışı önbellekli Service Worker ve Tauri masaüstü kabuğu (`src-tauri/src/main.rs`).

---

## 3. Klasör Hiyerarşisi

```text
lorn-yapay-zeka-destekli-ogrenme-platformu/
├── README.md                         # Proje kapak sayfası, V3 mimari özeti ve kurulum rehberi
├── ROADMAP.md                        # V3 Alfa yol haritası, kalite sınırları ve doğrulama durumu
├── PROJE_MAKALESI.md                 # Problem tanımı, çözüm mimarisi, hedef kitle ve kazanımlar makalesi
├── CONTRIBUTING.md                   # Açık kaynak katkı ve geliştirici rehberi
├── LICENSE                           # MIT Açık Kaynak Yazılım Lisansı
├── desktop/
│   └── main.cjs                      # Electron masaüstü uygulama kabuğu
├── public/
│   ├── sw.js                         # Çevrimdışı önbellek ve oto-güncelleme Service Worker'ı
│   └── icons/lorn-icon.svg           # PWA ve masaüstü vektörel uygulama ikonu
├── docs/                             # Teknik mimari, kalite denetimi, dağıtım ve V3 deney raporları
│   ├── ARCHITECTURE_OVERVIEW.md      # Katmanlı sistem mimarisi ve RAG + SM-2 entegrasyon özeti
│   ├── UI_UX_DESIGN_SPEC.md          # Çoklu tema tasarım tokenları ve ekran spesifikasyonları
│   ├── TEST_VE_KALITE_RAPORU.md      # Güvenlik, WCAG 2.2 AA ve performans temel denetim raporu
│   ├── CANLI_DAGITIM_REHBERI.md      # PostgreSQL 16, Docker/Podman ve Caddy SSL kurulum rehberi
│   └── alfa-raporlari/               # LORN V3 Alfa 1..17 geliştirme planları ve deney raporları
├── phases/                           # Temel 10 fazlık modüler görev arşivi (faz-1.md .. faz-10.md)
├── scripts/                          # V3 ilklendirme, izole test, PDF grafik okuma ve Piper TTS betikleri
├── deploy/                           # Caddyfile, Docker başlangıç betiği ve GitHub Actions CI şablonu
├── Dockerfile                        # Çok aşamalı, non-root (USER nextjs) Node 22 Alpine imajı
├── docker-compose.prod.yml           # PostgreSQL 16 + Next.js Standalone + Caddy SSL üretim yığını
├── prisma/                           # SQLite / PostgreSQL 16 şemaları ve V3 göç (migration) dosyaları
├── src/                              # Uygulama kaynak kodları (Next.js 15 App Router + React 19 + TS 5.8)
│   ├── app/                          # Sayfa rotaları (/today, /notebooks, /progress, /admin) ve API'ler
│   ├── components/                   # Erişilebilir arayüz bileşenleri ve uygulama kabuğu
│   ├── features/                     # Modüler özellikler (notebook-studio, study, test-engine, games, ...)
│   ├── lib/                          # Çekirdek algoritmalar (SM-2, güvenlik başlıkları, Türkçe i18n)
│   └── server/                       # Auth/RBAC, hibrit AI/RAG kanıt motoru, OCR ve belge işleme katmanı
└── tests/                            # 273 Vitest birim/entegrasyon testi ve Playwright E2E senaryoları
```

---

## 4. Dokümantasyon Yapısı ve Hızlı Bağlantılar

| Doküman | Açıklama | Bağlantı |
| :--- | :--- | :--- |
| **Kullanım rehberi** | İlk hesap, kaynak defterleri, notlar, kartlar, sınavlar, sınıflar, yapay zekâ ve yedekleme | [Resimli rehberi aç](./docs/KULLANIM_REHBERI.md) |
| **V3 Alfa Deney Raporları** | Alfa 1'den Alfa 17'ye kadar kanıt denetimi, hız, OCR, ses ve sınav deneyleri | [`docs/alfa-raporlari/README.md`](./docs/alfa-raporlari/README.md) |
| **Son Deney Raporu (Alfa 17)** | Konu odaklı özet, takip hesabı, ortak ilke çıkarımı ve 14,2x hızlanma raporu | [`docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA17.md`](./docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA17.md) |
| **Rol ve Sınıf Yetkileri** | Öğrenci, Eğitmen ve Yönetici yetki matrisi (Sınıf vs. Çalışma Grubu) | [`docs/alfa-raporlari/YETKILER.md`](./docs/alfa-raporlari/YETKILER.md) |
| **Ana Yol Haritası** | V3 geliştirme durumu, doğrulama sınırları ve mimari ilkeler | [`ROADMAP.md`](./ROADMAP.md) |
| **Proje Makalesi** | Problem tanımı, çözüm mimarisi, hedef kitle ve karşılaştırmalı analiz | [`PROJE_MAKALESI.md`](./PROJE_MAKALESI.md) |
| **Sistem Mimarisi Özeti** | Katmanlı yazılım mimarisi, RAG belge işleme hattı ve SM-2 motoru diyagramı | [`docs/ARCHITECTURE_OVERVIEW.md`](./docs/ARCHITECTURE_OVERVIEW.md) |
| **UI/UX Tasarım Rehberi** | Renk tokenları, kütüphane, bilgi kartı, test ve 3 sütunlu stüdyo düzeni | [`docs/UI_UX_DESIGN_SPEC.md`](./docs/UI_UX_DESIGN_SPEC.md) |
| **Canlı Dağıtım ve SSL Rehberi** | PostgreSQL 16 göçü, Docker/Podman + Caddy otomatik SSL kurulumu | [`docs/CANLI_DAGITIM_REHBERI.md`](./docs/CANLI_DAGITIM_REHBERI.md) |

---

## 5. Yerel Kurulum, Doğrulama ve Canlı Sunucu Dağıtımı

```bash
# 1. Yerel Kurulum (Node 22 + SQLite sıfır bağımlılıklı mod — varsayılan port: 3300)
npm ci
node scripts/init-v3.mjs
npm run db:generate
npx prisma migrate deploy
npm run build
npm start

# Geliştirme modu için (aynı 3300 portunu kullanır):
npm run dev

# Bilgisayarınıza bağımsız Masaüstü Uygulaması olarak kurmak ve yükseltmek için:
npm run desktop:build       # Rust, GTK 3 ve WebKitGTK 4.1 geliştirme araçları gerekir
npm run desktop:install     # Uygulama menüsüne ve 'lorn' komutuna kurar (~/.local/share/LORN)
npm run desktop:start       # Masaüstü uygulama penceresini doğrudan başlatır
npm run app:upgrade         # Kaynak kurulumunu ayrı dizinde derler, doğrular ve yedek alır
npm run app:upgrade:github  # GitHub'dan son güncellemeleri çekip uygulamayı yükseltir

# 2. Kalite Kapıları ve İzole Test Paketi (geçici SQLite ve 3310 test portu kullanır)
npm run typecheck
npm run lint
npm test
npm run test:e2e

# 3. Canlı Sunucu Dağıtımı (PostgreSQL 16 + Next.js Standalone + Caddy Otomatik SSL)
npm run db:pg:sync
cp .env.production.example .env.production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
LORN_SMOKE_URL="https://lorn.ornekalanadi.edu.tr" npm run smoke:verify
```

> **İsteğe Bağlı Yerel Zenginleştirme Araçları:** Yerel varsayılan mod dış API anahtarı gerektirmeden çalışır. Yerel LLM ve gelişmiş belge araçları için sistemde `Ollama` (`qwen2.5:7b`, `embeddinggemma`), taranmış PDF OCR için `poppler-utils` + `tesseract` (`tur`, `eng`), grafik okuma için `python3` (`opencv`, `numpy`) ve indirilebilir Türkçe MP3 podcast için `piper-tts` + `ffmpeg` bulunduğunda ilgili özellikler otomatik devreye girer (ayrıntılar için bkz. [`KAYNAK-DEFTERI-ALFA6.md`](./docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA6.md) ve [`KAYNAK-DEFTERI-ALFA7.md`](./docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA7.md)).

---

<div align="center">
  <sub>© 2026 Muharrem Ünal • Bartın Üniversitesi Bartın MYO Elektronik ve Otomasyon Bölümü • GitHub: <a href="https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu">mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu</a></sub>
</div>
