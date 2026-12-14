# LORN — Yapay Zekâ Kodlama Kuralları (`.cursor/rules`)

Bu dizin, **Proje Geliştirme Aşamaları ve Onay Çizelgesi (Aşama C-c ve C-d)** kapsamında hem **token tüketimini düşürmek** hem de geliştirme boyunca **4 temel mühendislik ilkesini** zorunlu kılmak amacıyla yapılandırılmıştır.

> **Token Tasarrufu Mimarisi:** Yalnızca `00-project-core.mdc` her zaman aktiftir (`alwaysApply: true`). Diğer tüm kural dosyaları `globs` tanımı sayesinde **sadece ilgili klasördeki kod dosyaları düzenlenirken** otomatik olarak bağlama eklenir; böylece gereksiz token şişmesi önlenir.

---

## Kural Dosyaları ve 4 Temel İlke Eşlemesi

| Kural Dosyası | Öncelenen Temel İlke | Yükleme Modu (`globs`) | Kapsam Özeti |
| :--- | :--- | :--- | :--- |
| [`00-project-core.mdc`](./00-project-core.mdc) | **Çekirdek Mimari & Tek Aktif Faz** | `alwaysApply: true` | Sabit teknoloji sürümleri, TypeScript strict kuralları, tek aktif faz izolasyonu |
| [`01-security.mdc`](./01-security.mdc) | **(i) Güvenlik** | `src/server/**`, `src/app/api/**`, `prisma/**` | Zod `.strict()` doğrulama, RBAC/IDOR denetimi, PDF magic-byte kontrolü, `<source_context>` prompt injection izolasyonu, CSP/HSTS başlıkları |
| [`02-performance.mdc`](./02-performance.mdc) | **(ii) Performans ve Hız** | `src/server/**`, `prisma/**`, `src/app/**` | N+1 sorgu yasağı, SM-2 bileşik indeksleri, SHA-256 RAG önbelleği, asenkron PDF parçalama, `< 115 KB` ilk yükleme JS hedefi |
| [`03-user-experience.mdc`](./03-user-experience.mdc) | **(iii) Kullanıcı Deneyimi (UX)** | `src/**/*.tsx` | 4 ekran durumu (Skeleton/Boş/Hata/Veri), PDF'ten karta tek tık geçiş, klavye kısayolları (`Space`, `1-4`, `S`), `Bilmiyorum` seçeneği, WCAG 2.2 AA |
| [`04-frontend-design.mdc`](./04-frontend-design.mdc) | **(iv) Front-End Tasarım Kalitesi** | `src/**/*.tsx`, `src/**/*.css`, `tailwind.config.*` | Koyu uzay laciverti (`#0A092D`, `#2E3856`, `#4255FF`) tasarım tokenları, 3 sütunlu Notebook/Studio ergonomisi, 3B kart çevirme animasyonu ve yazdırma stili |
| [`05-ai-and-rag.mdc`](./05-ai-and-rag.mdc) | **RAG Atıf Doğruluğu & AI Katmanı** | `src/server/ai/**`, `src/features/notebook-studio/**` | Seçili kaynak sınırı, satır içi `[1]` kaynak atfı, 8 Studio çıktısı için Zod şeması, çevrimdışı yerel fallback |
| [`06-token-budget.mdc`](./06-token-budget.mdc) | **Token Dostu Bağlam Disiplini** | Manuel (`@06-token-budget`) | Faz başına ayrı sohbet (chat), yalnızca aktif `faz-N.md` okuma ve disk tabanlı ilerleme kaydı |
