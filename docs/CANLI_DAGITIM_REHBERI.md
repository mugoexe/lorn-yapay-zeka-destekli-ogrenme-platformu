# LORN — Üretim Derlemesi, PostgreSQL 16 Göçü ve SSL Canlı Sunucu Dağıtım Rehberi (Faz 10 / Aşama E & F)

**Proje:** LORN — Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu  
**Kurum:** Bartın Üniversitesi — Bartın Meslek Yüksekokulu — Elektronik ve Otomasyon Bölümü  
**Geliştirici:** Muharrem Ünal (`muharremuunal@gmail.com`)  
**Danışman:** Öğr. Gör. Celal DEMİR

Bu rehber, **Proje Geliştirme Aşamaları ve Onay Çizelgesi** içerisindeki **Aşama E** (*Production build, `.env` ve veritabanı geçişleri*) ile **Aşama F** (*SSL aktif, alan adı yönlendirilmiş canlı sunucu kurulumu ve duman testi*) adımlarını eksiksiz uygulamak üzere hazırlanmıştır.

---

## 1. Dağıtım Mimarisi Genel Bakış

```mermaid
flowchart LR
    U["Öğrenci / Eğitmen Tarayıcısı"] -->|"HTTPS 443 (TLS 1.3 + HSTS)"| C["Caddy 2.9 Reverse Proxy\n(Otomatik Let's Encrypt SSL)"]
    C -->|"İç Ağ: app:3000"| A["Next.js 15 Standalone\n(Non-Root USER nextjs)"]
    A -->|"Prisma 6 ORM"| P[("PostgreSQL 16 Alpine\n(Kalıcı Veri Birimi)")]
    A -->|"İzole Dosya Sistemi"| V[("lorn_uploads\n(/app/storage/uploads)")]
    A -->|"Yapılandırılmış JSON"| G["Google Gemini 2.5 Flash API"]
```

---

## 2. Ön Hazırlık: Alan Adı (DNS) ve Güvenlik Anahtarları

1. **DNS Yönlendirmesi:** Alan adı yönetim panelinizden (Cloudflare, Natro, Turhost vb.) canlı alt alan adınızı sunucunuzun genel IPv4 adresine yönlendirin:
   - Tip: `A` | Ad: `lorn` (veya `@`) | Değer: `<SUNUCU_IPV4_ADRESI>` | TTL: `300`
2. **Güvenlik Duvarı (Firewall):** Sunucuda yalnızca `22/tcp` (SSH), `80/tcp` (HTTP → HTTPS yönlendirme ve ACME doğrulaması) ve `443/tcp+udp` (HTTPS / HTTP3) portlarını açın. PostgreSQL (`5432`) dış dünyaya **kapalı** kalmalıdır.
3. **Kriptografik `AUTH_SECRET` Üretimi:**
   ```bash
   openssl rand -hex 32
   ```

---

## 3. Yöntem A — VPS / Bulut Sunucu Üzerinde Tek Komutla Kurulum (Docker veya Podman + Otomatik SSL)

1. **Depoyu Sunucuya Klonlayın:**
   ```bash
   git clone https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu.git
   cd lorn-yapay-zeka-destekli-ogrenme-platformu
   ```

2. **Üretim `.env.production` Dosyasını Oluşturun:**
   ```bash
   cp .env.production.example .env.production
   nano .env.production
   ```
   Aşağıdaki alanları kendi canlı bilgilerinizle doldurun:
   - `LORN_DOMAIN="lorn.alanadiniz.edu.tr"`
   - `NEXT_PUBLIC_APP_URL="https://lorn.alanadiniz.edu.tr"`
   - `NEXTAUTH_URL="https://lorn.alanadiniz.edu.tr"`
   - `POSTGRES_PASSWORD="<güçlü-veritabanı-şifresi>"`
   - `DATABASE_URL="postgresql://lorn_prod:<güçlü-veritabanı-şifresi>@postgres:5432/lorn_production?schema=public&sslmode=prefer"`
   - `AUTH_SECRET="<openssl-rand-hex-32-çıktısı>"`
   - `AI_PROVIDER="gemini"` ve `GEMINI_API_KEY="<gemini-api-anahtarınız>"`

3. **Konteyner Yığınını Derleyin ve Başlatın:**
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
   *(Podman kullanan sunucularda aynı komutu `podman compose -f docker-compose.prod.yml --env-file .env.production up -d --build` şeklinde çalıştırabilirsiniz.)*

   Başlangıç sırasında `deploy/docker-entrypoint.sh` otomatik olarak:
   - PostgreSQL 16 şemasını (`prisma/schema.postgresql.prisma`) senkronize eder,
   - `/app/storage/uploads` dizinini `nextjs` (`uid 1001`) kullanıcısıyla hazırlar,
   - Next.js `standalone` sunucusunu ayağa kaldırır,
   - `Caddy` ise `LORN_DOMAIN` için saniyeler içinde ücretsiz **Let's Encrypt SSL/TLS sertifikasını** alıp tüm `http://` trafiğini `https://` adresine yönlendirir.

4. **(İsteğe Bağlı) Demo/Seed Hesaplarını Yükleme:**
   ```bash
   docker exec -it lorn-app npx tsx prisma/seed.ts
   ```

---

## 4. Yöntem B — Yönetilen Bulut Platformlarına Dağıtım (Railway / Render / Vercel + Neon PostgreSQL 16)

1. **Neon veya Supabase** üzerinde yeni bir **PostgreSQL 16** veritabanı oluşturun ve `sslmode=require` içeren bağlantı adresini kopyalayın.
2. **Railway** veya **Render** üzerinde GitHub deponuzu (`mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu`) bağlayın:
   - Railway / Render kökteki `Dockerfile` dosyasını otomatik algılar; özel alan adı ve SSL sertifikasını otomatik tanımlar.
   - Ortam değişkenlerine `.env.production.example` içindeki anahtarları (`DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `AI_PROVIDER`, `GEMINI_API_KEY`) ekleyin.
3. **Vercel** kullanılacaksa Build Command alanına şu komutu girin:
   ```bash
   npm run db:pg:sync && npm run db:pg:generate && npx prisma db push --schema=prisma/schema.postgresql.prisma && next build
   ```

---

## 5. Canlı Sistem Fonksiyonel Doğrulama (Aşama F Smoke Test)

Canlı sunucu ayağa kalktıktan sonra yerel bilgisayarınızdan veya sunucu üzerinden otomatik duman testini çalıştırın:

```bash
LORN_SMOKE_URL="https://lorn.alanadiniz.edu.tr" npm run smoke:verify
```

Otomatik duman testi ve manuel kontrol listesi:
- [x] **`/api/health`:** `200 OK`, `"database": "connected"` ve `CSP` / `HSTS` / `X-Frame-Options: DENY` başlıkları aktif.
- [x] **SSL & Güvenli Çerezler:** `https://` kilit simgesi aktif, HTTP → HTTPS yönlendirmesi çalışıyor ve giriş sonrası `__Secure-lorn.session-token` (`HttpOnly`, `Secure`, `SameSite=Lax`) çerezi atanıyor.
- [x] **Bilgi Kartları & SM-2:** Kayıt/Giriş → Set oluşturma → 3B kart çevirme (`Space`), TTS sesli okuma (`S`) ve `1–4` SM-2 aralıklı tekrar puanlaması çalışıyor.
- [x] **3 Sütunlu AI Not Defteri & Studio:** PDF yükleme (`<= 20 MB`, `%PDF-` doğrulamalı) → `[1]` atıflı özet çıkarma → `Studio` üzerinden tek tıkla Bilgi Kartı, Test ve Zihin Haritası üretimi çalışıyor.
- [x] **Özel Hata Ekranları:** Olmayan bir adreste Türkçe koyu temalı `404` (`src/app/not-found.tsx`) kurtarma ekranı görüntüleniyor.
- [x] **GitHub Actions CI Aktivasyonu:** Hazır CI iş akışı şablonu `deploy/github-actions-ci.yml` içerisindedir; GitHub web arayüzünden (**Actions → New workflow → set up a workflow yourself**) veya `workflow` yetkili kişisel erişim anahtarıyla `.github/workflows/ci.yml` konumuna kopyalanarak aktifleştirilebilir.


