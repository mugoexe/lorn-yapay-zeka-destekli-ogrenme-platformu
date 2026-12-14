# Faz 1 — Proje Altyapısı, Veritabanı Şeması ve Koyu Tema Tasarım Sistemi

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Yok

## Hedef
Next.js 15 + TypeScript strict uygulama iskeletini, Zod doğrulamalı ortam değişkenlerini, HTTP güvenlik başlıklarını, tüm modülleri kapsayan Prisma veri modelini ve LORN koyu uzay laciverti (`#0A092D`) uygulama kabuğunu hatasız ayağa kaldırmak.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `docs/ARCHITECTURE_OVERVIEW.md`
- `docs/UI_UX_DESIGN_SPEC.md`
- `.cursor/rules/00-project-core.mdc`, `01-security.mdc`, `02-performance.mdc`, `04-frontend-design.mdc`

## Görevler (TODO)
- [x] **1.1** `package.json` dosyasını (`Next.js 15.2.x`, `React 19.0.x`, `TypeScript 5.8.x`, `Tailwind 3.4.x`, `Prisma 6.4.x`, `Zod 3.24.x`, `Lucide`, `Framer Motion`, `Vitest`) yapılandır ve bağımlılıkları kur.
- [x] **1.2** `tsconfig.json` içinde `strict: true`, `noUncheckedIndexedAccess: true` ve `@/*` (`src/*`) yol takma adını etkinleştir; ESLint + Prettier kurallarını tanımla.
- [x] **1.3** `src/server/env.ts` içinde tüm ortam değişkenlerini `.strict()` Zod şemasıyla doğrula ve eksiksiz `.env.example` dosyasını oluştur.
- [x] **1.4** `prisma/schema.prisma` içinde çekirdek modelleri (`User`, `Folder`, `ClassGroup`, `StudySet`, `Flashcard`, `StudyProgress`, `Notebook`, `NotebookSource`, `SourceChunk`, `NotebookMessage`, `StudioArtifact`, `TestAttempt`) ve bileşik indeksleri tanımla; ilk veritabanı göçünü çalıştır ve `src/server/db.ts` tekil istemcisini yaz.
- [x] **1.5** `next.config.mjs` üzerinde `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` ve `Permissions-Policy` başlıklarını yapılandır.
- [x] **1.6** `tailwind.config.ts` ve `src/app/globals.css` içinde LORN koyu tema tasarım tokenlarını (`#0A092D`, `#1A1D3B`, `#2E3856`, `#1E1F24`, `#4255FF`, `#18AE79`, `#FF725B`) ve `src/lib/i18n/tr.ts` merkezi Türkçe dil sözlüğünü kur.
- [x] **1.7** Yeniden kullanılabilir temel UI bileşenlerini (`Button`, `Input`, `Card`, `Badge`, `Dialog`, `Skeleton`, `Switch`, `Toast`) oluştur.
- [x] **1.8** Kütüphane referans görselindeki daraltılabilir **Sol Kenar Çubuğu (`Sidebar`)**, global arama + `+` butonlu **Üst Bar** ve yüzen **`Ask LORN ✨`** tetikleyicisini içeren uygulama kabuğunu (`AppShell`) kodla.
- [x] **1.9** Veritabanı bağlantısını denetleyen `/api/health` uç noktasını ve Vitest temel doğrulama testini yaz.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] `src/server/env.ts` geçersiz veya eksik ortam değişkeninde sunucu başlangıcını durduruyor mu?
- [x] `/api/health` yanıtında CSP, HSTS ve `X-Content-Type-Options: nosniff` başlıkları dönüyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Prisma istemcisi `globalThis` üzerinde önbellekleniyor ve kök `layout.tsx` React Server Component olarak kalıyor mu?
- [x] `StudyProgress([userId, nextReviewAt])` ve `NotebookSource([notebookId, isSelected])` bileşik indeksleri tanımlı mı?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Tüm etkileşimli elemanlarda klavye odak halkaları (`:focus-visible`) ve `Skeleton` yüklenme bileşenleri hazır mı?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Koyu tema renk hiyerarşisi sabit hex yerine Tailwind semantik tokenlarından okunuyor ve `360px–1920px` aralığında taşma yapmıyor mu?

## Bitti Tanımı (Definition of Done)
- [x] `npm run typecheck`, `npm run lint`, `npm test` ve `npm run build` sıfır hata ile tamamlanıyor.
- [x] `npm run dev` ile uygulama ve `/api/health` (`200 OK`) yerel ortamda hatasız çalışıyor; değişiklikler GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-1.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` altındaki güvenlik, performans, UX ve front-end kurallarına tam uyarak **Görev 1.1**'den başla; her görevi doğrulayarak sırayla tamamla.
