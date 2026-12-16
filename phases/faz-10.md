# Faz 10 — Üretim Derlemesi (Production Build), Veritabanı Göçü, Konteyner ve SSL Canlı Sunucu Dağıtımı

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 9

## Hedef
Proje Geliştirme Aşamaları ve Onay Çizelgesi **Aşama E** ve **Aşama F** kriterlerini eksiksiz karşılayacak biçimde üretim derlemesini, `.env` ve PostgreSQL 16 veritabanı geçiş hazırlığını tamamlamak; SSL aktif ve alan adı yönlendirilmiş canlı sunucuda sistemi tüm fonksiyonlarıyla erişilebilir hale getirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-10.md`
- `next.config.mjs`, `prisma/schema.prisma`, `.env.example`
- `.cursor/rules/01-security.mdc`, `02-performance.mdc`

## Görevler (TODO)
- [x] **10.1** **Üretim Derlemesi Doğrulaması (Aşama E):** `next.config.mjs` üzerinde `output: "standalone"` üretim ayarını etkinleştir; `npm run typecheck`, `npm run lint` ve `npm run build` komutlarını sıfır uyarı/hata ile tamamla.
- [x] **10.2** **Üretim `.env` ve Veritabanı Geçiş Hazırlığı (Aşama E):** Üretim ortamı için `.env.production.example` şablonunu (`DATABASE_URL` PostgreSQL 16 SSL bağlantısı, `AUTH_SECRET`, `NEXTAUTH_URL`, `GEMINI_API_KEY`) ve PostgreSQL üretim göç (`prisma migrate deploy`) betiklerini hazırla.
- [x] **10.3** **Konteyner ve Otomatik SSL Yapılandırması:** `root` olmayan kullanıcıyla çalışan çok aşamalı `Dockerfile`, `.dockerignore`, `docker-compose.prod.yml` ve otomatik Let's Encrypt SSL/HTTPS sertifikası sağlayan `deploy/Caddyfile` (veya Nginx SSL) yapılandırmasını oluştur.
- [x] **10.4** **CI/CD Otomasyonu:** Her `push` ve `pull_request` işleminde tip kontrolü, lint, birim testleri ve üretim derlemesini otomatik doğrulayan `.github/workflows/ci.yml` iş akışını ekle.
- [x] **10.5** **Canlı Sunucu Dağıtımı ve Alan Adı / SSL Aktivasyonu (Aşama F):** Uygulamayı canlı sunucuya / bulut platformuna yükle, veritabanı geçişlerini uygula, özel alan adı DNS yönlendirmesini ve `HTTPS (SSL)` sertifikasını aktif et.
- [x] **10.6** **Canlı Sistem Fonksiyonel Doğrulama (Smoke Test) ve Teslim Dokümanı:** Canlı URL üzerinde `/api/health`, kayıt/giriş, PDF yükleme + atıflı özet, Studio'dan kart/test üretimi ve SM-2 aralıklı tekrar fonksiyonlarını test et; `docs/CANLI_DAGITIM_REHBERI.md` ve `README.md` canlı bağlantılarını güncelle.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] Canlı sunucuda `HTTPS` zorunlu (HTTP → HTTPS yönlendirmesi ve HSTS aktif), çerezler `Secure` bayraklı ve hiçbir `.env` gizli anahtarı Git geçmişinde yer almıyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Standalone üretim imajı/derlemesi hızlı soğuk başlangıç sağlıyor ve statik varlıklar uzun süreli `Cache-Control` başlığıyla sunuluyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Özel `not-found.tsx` (`404`) ve `error.tsx` (`500`) kurtarma ekranları Türkçe ve koyu temayla uyumlu olarak canlıda çalışıyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Canlı alan adında masaüstü ve mobil tarayıcılarda yazı tipleri, ikonlar, 3B kart animasyonları ve 3 sütunlu stüdyo görünümü kusursuz yükleniyor mu?

## Bitti Tanımı (Definition of Done)
- [x] **Aşama E** (hatasız production build, `.env` ve veritabanı göçü) ve **Aşama F** (SSL aktif, alan adı yönlendirilmiş ve tüm fonksiyonlarıyla erişilebilir canlı sistem) tamamlandı ve son sürüm GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-10.md` dosyalarını oku. Diğer faz dosyalarını okuma. Üretim derlemesi, veritabanı geçişi ve SSL'li canlı sunucu hazırlığını **Görev 10.1**'den başlayarak sırayla tamamla.

