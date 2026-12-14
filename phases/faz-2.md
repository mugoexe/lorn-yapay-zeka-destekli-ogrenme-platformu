# Faz 2 — Kimlik Doğrulama (Auth/RBAC) ve Kütüphane / Klasör / Sınıf / Set Yönetimi

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 1

## Hedef
Güvenli kullanıcı oturumu ve rol tabanlı yetkilendirmeyi (`STUDENT`, `INSTRUCTOR`, `ADMIN`) kurmak; Quizlet *Your Library* referans ekranındaki sekmeli kişisel kütüphaneyi, klasör/sınıf organizasyonunu ve bilgi kartı seti CRUD editörünü tamamlamak.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-2.md`
- `prisma/schema.prisma`, `src/lib/i18n/tr.ts`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.1)

## Görevler (TODO)
- [x] **2.1** Auth.js (`next-auth v5`) kimlik doğrulama altyapısını, `bcryptjs` (cost >= 12) şifrelemesini, `httpOnly` oturum çerezlerini ve giriş/kayıt sayfalarını (`/login`, `/register`) oluştur.
- [x] **2.2** Sunucu tarafında yeniden kullanılabilir `requireAuth()`, RBAC rol denetimi, kaynak sahipliği (IDOR) doğrulayıcısı ve IP/kullanıcı bazlı kayan pencere hız sınırlandırıcısını (`rateLimiter`) yaz.
- [x] **2.3** Sol menüdeki `+ Yeni Klasör` ve *Sabitlenenler (`Pinned`)* özellikleriyle klasör ve sınıf (`ClassGroup`) oluşturma, düzenleme, sabitleme ve silme Server Action'larını geliştir.
- [x] **2.4** **Kütüphanem (`/library`)** ekranını referans tasarıma birebir uygun olarak kodla: kategori filtre hapları (*Bilgi Kartları, Kaynak Defterleri, Etkinlikler, Sınıflar, Klasörler, Deneme Testleri*), hızlı set oluşturma çağrı şeridi (*Create a flashcard set*) ve set içi anlık arama/sıralama.
- [x] **2.5** Bilgi kartı seti oluşturma ve düzenleme ekranını (`/sets/new`, `/sets/[id]/edit`) geliştir: başlık, açıklama, görünürlük (`PRIVATE`, `CLASS_ONLY`, `PUBLIC`), dinamik terim-tanım-ipucu kart satırları ve sıralama.
- [x] **2.6** Metin veya CSV yapıştırarak saniyeler içinde toplu kart içe aktarma (*Bulk Import*) aracını ekle.
- [x] **2.7** Üst bardaki global arama motorunu (kullanıcının yetkili olduğu setler, kartlar ve not defterleri içinde hızlı arama) tamamla ve örnek başlangıç verisi (`prisma/seed.ts`) hazırla.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] Başka bir kullanıcıya ait `PRIVATE` set veya klasöre ID üzerinden erişim/düzenleme denemesi sunucuda `403/404` ile engelleniyor mu (IDOR testi)?
- [x] Giriş uç noktasında hız sınırlandırma (ardışık başarısız deneme koruması) ve tüm formlarda `.strict()` Zod doğrulaması aktif mi?
### (ii) Performans ve Hız Kontrolü
- [x] Kütüphane listesi N+1 sorgu yapmadan yalnızca özet alanları (`id`, `title`, `_count.cards`, `updatedAt`) seçerek sayfalanmış (`take <= 50`) getiriyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Kütüphane ve klasör ekranlarında *Skeleton*, *Boş durum (CTA butonlu)*, *Hata* ve *Veri* durumlarının dördü de eksiksiz çalışıyor mu?
- [x] Klasör sabitleme ve kart ekleme/silme işlemlerinde `useOptimistic` ve doğrulama hatalarında girdi koruma aktif mi?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Kütüphane sekme hapları, set kartları ve form alanları `#0A092D` / `#1A1D3B` / `#2E3856` tasarım sistemiyle görsel uyum içinde mi?

## Bitti Tanımı (Definition of Done)
- [x] Kayıt, giriş, klasör sabitleme, set/kart CRUD, CSV içe aktarma ve IDOR birim testleri sıfır hatayla geçiyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-2.md` dosyalarını oku. Diğer faz dosyalarını bağlama yükleme. `.cursor/rules/` kurallarına uyarak **Görev 2.1**'den başla ve Faz 2'yi adım adım tamamla.
