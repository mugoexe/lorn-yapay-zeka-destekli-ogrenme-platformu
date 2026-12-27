# LORN — Token-Dostu Faz Bazlı Geliştirme Yol Haritası (Roadmap)

**Aktif Faz:** `✅ Tüm Fazlar Tamamlandı (Faz 1 .. Faz 10 — Canlı Dağıtıma Hazır)` → [`docs/CANLI_DAGITIM_REHBERI.md`](../../docs/CANLI_DAGITIM_REHBERI.md)

> **Token-Dostu Agent Talimatı (Zorunlu):** Bağlam şişmesini (*context bloat*) önlemek için aynı anda **yalnızca bu `ROADMAP.md` dosyasını ve yukarıdaki tek `Aktif Faz` dosyasını (`phases/faz-N.md`)** oku. Tamamlanmış veya gelecekteki diğer `faz-*.md` dosyalarını kesinlikle bağlama yükleme. Her faz **ayrı ve temiz bir yapay zekâ sohbetinde (New Chat)** çalıştırılır.

---

## 1. Faz Durum ve Takip Tablosu

Durum Göstergeleri: `⬜ Bekliyor` | `🟦 Aktif (Sıradaki)` | `✅ Tamamlandı`

| Faz | Faz Başlığı ve Kapsamı | Bağımlılık | Durum | Token-Dostu Görev Dosyası |
| :---: | :--- | :---: | :---: | :--- |
| **Faz 1** | Proje İskeleti, Prisma Veri Modeli, Güvenlik Başlıkları ve Koyu Tema Kabuğu | Yok | ✅ Tamamlandı | [`phases/faz-1.md`](../../phases/faz-1.md) |
| **Faz 2** | Kimlik Doğrulama (Auth/RBAC) ve Kütüphane / Klasör / Bilgi Kartı Seti Yönetimi | Faz 1 | ✅ Tamamlandı | [`phases/faz-2.md`](../../phases/faz-2.md) |
| **Faz 3** | Bilgi Kartları (`Flashcards`), TTS Sesli Telaffuz, SM-2 Aralıklı Tekrar ve `Learn` Modu | Faz 2 | ✅ Tamamlandı | [`phases/faz-3.md`](../../phases/faz-3.md) |
| **Faz 4** | Özelleştirilebilir Sınav Motoru (`Test`), Yazılı Değerlendirme ve `Testi Yazdır` | Faz 3 | ✅ Tamamlandı | [`phases/faz-4.md`](../../phases/faz-4.md) |
| **Faz 5** | Oyunlaştırılmış Öğrenme Modları (`Match`, `Blocks`, `Blast`), Seri ve Liderlik Tablosu | Faz 3 | ✅ Tamamlandı | [`phases/faz-5.md`](../../phases/faz-5.md) |
| **Faz 6** | Çok Kaynaklı PDF Yükleme, Belge Ayrıştırma ve Satır İçi Atıflı RAG Not Defteri | Faz 2 | ✅ Tamamlandı | [`phases/faz-6.md`](../../phases/faz-6.md) |
| **Faz 7** | Dönüşüm Stüdyosu (`Studio`): PDF'ten Tek Tıkla Kart, Test, Zihin Haritası ve Sesli Özet | Faz 3, 4, 6 | ✅ Tamamlandı | [`phases/faz-7.md`](../../phases/faz-7.md) |
| **Faz 8** | Sınıflar (`Classes`), Çalışma Grupları, Paylaşım/Klonlama, Bildirimler ve Admin/KVKK | Faz 2, 6 | ✅ Tamamlandı | [`phases/faz-8.md`](../../phases/faz-8.md) |
| **Faz 9** | Fonksiyonel Testler, Uç Durum (Edge-Case) Denemeleri, Erişilebilirlik ve Performans Denetimi | Faz 4, 5, 7, 8 | ✅ Tamamlandı | [`phases/faz-9.md`](../../phases/faz-9.md) |
| **Faz 10** | Üretim Derlemesi (Production Build), Veritabanı Göçü, Konteyner ve SSL Canlı Sunucu Dağıtımı | Faz 9 | ✅ Tamamlandı | [`phases/faz-10.md`](../../phases/faz-10.md) |

---

## 2. Projede Kullanılacak Teknolojiler ve Net Sürümleri

Tüm paket ve çalışma zamanı sürümleri, yerel geliştirme ortamıyla (`Linux / Node 22`) ve canlı sunucu dağıtımıyla tam uyumlu olacak biçimde sabitlenmiştir:

| Katman | Teknoloji / Kütüphane | Sabit Sürüm | Seçim Gerekçesi |
| :--- | :--- | :--- | :--- |
| **Çalışma Zamanı** | **Node.js (LTS)** & **npm** | `v22.14.x` / `10.9.x` | Yüksek I/O performansı, yerleşik Web Crypto desteği ve kararlı paket yönetimi |
| **Programlama Dili** | **TypeScript** | `5.8.x` | `strict: true` ve `noUncheckedIndexedAccess: true` ile derleme zamanı tam tip güvenliği |
| **Full-Stack Çatı** | **Next.js (App Router)** & **React** | `15.2.x` / `19.0.x` | React Server Components (RSC), düşük istemci JS yükü, tip güvenli Server Actions ve SSE akışı |
| **Stil & Tasarım** | **Tailwind CSS** + **Radix UI (`shadcn/ui`)** | `3.4.x` / `1.1.x` | Semantik koyu tema tokenları (`#0A092D`, `#2E3856`, `#4255FF`) ve erişilebilir (ARIA) bileşenler |
| **İkon & Animasyon** | **Lucide React** & **Framer Motion** | `0.475.x` / `12.4.x` | 60fps 3B kart çevirme ve oyun animasyonları (`prefers-reduced-motion` uyumlu) |
| **ORM & Veritabanı** | **Prisma ORM** (`SQLite` Yerel / `PostgreSQL` Prod) | `6.4.x` / `PG 16.x` | Parametreli güvenli sorgular, yerel ortamda sıfır bağımlılıklı çalışma, üretimde yönetilen PostgreSQL 16 uyumu |
| **Kimlik & Şifreleme** | **Auth.js (`next-auth`)** & **bcryptjs** | `5.0.0-beta.25` / `3.0.x` | `httpOnly` güvenli oturum yönetimi, `STUDENT`/`INSTRUCTOR`/`ADMIN` RBAC desteği |
| **Şema & XSS Koruması** | **Zod** & **isomorphic-dompurify** | `3.24.x` / `2.22.x` | Girdi, `.env` ve AI JSON çıktılarında `.strict()` doğrulama; zengin metin XSS temizliği |
| **AI & RAG Motoru** | **Google Gen AI SDK (`@google/genai`)** | `1.0.x` (`gemini-2.5-flash`) | Düşük gecikmeli atıflı özetleme, `text-embedding-004` vektörleme, yapılandırılmış JSON üretimi + çevrimdışı yerel fallback |
| **PDF Ayrıştırma** | **unpdf** | `0.12.x` | Sunucu tarafında sayfa numaralı güvenli PDF metin çıkarma (referans atıfları için) |
| **Ses & Zihin Haritası** | **Web Speech API** & **Mermaid** | Tarayıcı Yerleşik / `11.4.x` | Ek sunucu maliyeti olmadan bilgi kartı TTS (`🔊`), *Sesli Özet* ve etkileşimli *Zihin Haritası* |
| **Test & Kalite** | **Vitest**, **Testing Library** & **Playwright** | `3.0.x` / `16.2.x` / `1.50.x` | SM-2 ve RAG birim testleri ile uçtan uca (E2E) tarayıcı ve uç durum testleri |
| **Kod Standartları** | **ESLint** & **Prettier** | `9.21.x` / `3.5.x` | Tutarlı kod biçimi ve statik hata analizi |
| **Dağıtım & SSL** | **Docker / Podman** + **Caddy / Nginx (Let's Encrypt)** | `Multi-stage Node 22-alpine` | Otomatik SSL/HTTPS sertifikası, alan adı yönlendirmesi ve izole üretim konteyneri |

---

## 3. Öncelenen 4 Temel Mühendislik İlkesi

Hem her bir `phases/faz-*.md` kontrol listesinde hem de [`.cursor/rules/`](../../.cursor/rules/README.md) kural dosyalarında aşağıdaki dört ilke zorunlu kalite kapısı olarak tanımlanmıştır:

| # | Temel İlke | Mimari ve Uygulama Standartları | İlgili Kural Dosyası |
| :---: | :--- | :--- | :--- |
| **(i)** | **Güvenlik** | `.strict()` Zod girdi/env doğrulaması, sunucu taraflı RBAC ve kaynak sahipliği (IDOR) kontrolü, PDF yüklemelerinde boyut (`<= 20 MB`) + `%PDF-` magic-byte doğrulaması, `<source_context>` XML etiketleriyle Prompt Injection izolasyonu, hız sınırlandırma (Rate Limit), XSS temizliği ve CSP/HSTS güvenlik başlıkları. | [`.cursor/rules/01-security.mdc`](../../.cursor/rules/01-security.mdc) |
| **(ii)** | **Performans ve Hız** | React Server Components (RSC) varsayılan mimarisi, N+1 sorgu yasağı, SM-2 (`[userId, nextReviewAt]`) ve RAG (`[notebookId, isSelected]`) bileşik indeksleri, SHA-256 tabanlı AI/RAG önbellekleme, asenkron PDF parçalama, ağır modüllerde `next/dynamic` tembel yükleme ve `< 115 KB` ilk yükleme JS bütçesi. | [`.cursor/rules/02-performance.mdc`](../../.cursor/rules/02-performance.mdc) |
| **(iii)** | **Kullanıcı Deneyimi (UX)** | Her veri ekranında 4 zorunlu durum (*Skeleton, Boş, Hata, Veri*), 3 sütunlu Notebook `Studio` panelinden bilgi kartlarına ve teste tek tıkla sürtünmesiz geçiş, tam klavye kısayolları (`Space`, `1-4`, `S`, `Esc`), `useOptimistic` ile sıfır gecikmeli etkileşim, sınavda `Bilmiyorum` seçeneği, tıklanabilir `[1]` PDF sayfa atıfları ve WCAG 2.2 AA erişilebilirlik. | [`.cursor/rules/03-user-experience.mdc`](../../.cursor/rules/03-user-experience.mdc) |
| **(iv)** | **Front-End Tasarım Kalitesi** | Göz yormayan koyu uzay laciverti tasarım sistemi (`#0A092D` zemin, `#1A1D3B` yüzey, `#2E3856` kart, `#4255FF` vurgu), 60fps 3B kart çevirme animasyonu, masaüstünde ergonomik 3 sütunlu stüdyo / mobilde çekmeceli duyarlı (*responsive*) yapı, `Testi Yazdır` için özel `@media print` mizanpajı ve merkezi Türkçe dil yönetimi (`tr.ts`). | [`.cursor/rules/04-frontend-design.mdc`](../../.cursor/rules/04-frontend-design.mdc) |

---

## 4. Token-Dostu Mimari ve Faz Çalıştırma Protokolü (Aşama D Akışı)

Bağlam şişmesini önlemek ve yüksek kod kalitesini korumak için her fazda aşağıdaki döngü uygulanır:

```mermaid
flowchart LR
    A["1. Yeni Sohbet Aç\n(New Chat)"] --> B["2. Yalnızca ROADMAP.md\nve Aktif faz-N.md Oku"]
    B --> C["3. Görevleri Sırayla Kodla\n(N.1 -> N.2 -> ...)"]
    C --> D["4. Doğrula: typecheck,\nlint, test & 4 İlke Kontrolü"]
    D --> E["5. faz-N.md Kutularını [x] Yap\n& ROADMAP.md Güncelle"]
    E --> F["6. Git Commit & GitHub Push\n-> Sonraki Faz İçin Yeni Sohbet"]
```

1. **Bağlam İzolasyonu:** `.cursorignore` kilit dosyalarını ve derleme çıktılarını filtreler; glob tabanlı `.cursor/rules/*.mdc` kuralları yalnızca ilgili dosya türü açıldığında devreye girer.
2. **Faz Başına Ayrı Sohbet:** Bir faz tamamlandığında sohbet kapatılır; ilerleme durumu sohbet geçmişinde değil, doğrudan `phases/faz-N.md` ve `ROADMAP.md` üzerindeki `[x]` işaretleriyle diskte ve Git geçmişinde tutulur.

