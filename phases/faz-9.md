# Faz 9 — Fonksiyonel Testler, Uç Durum (Edge-Case) Denemeleri, Erişilebilirlik ve Performans Denetimi

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 4, Faz 5, Faz 7, Faz 8

## Hedef
Proje Geliştirme Aşamaları ve Onay Çizelgesi **Aşama D-c** kapsamında çalışan sistem üzerinde tüm fonksiyonel akışları, uç durum (*edge-case*) senaryolarını, güvenlik sınırlarını, erişilebilirliği ve performans bütçesini otomatik testlerle doğrulamak.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-9.md`
- `tests/`, `vitest.config.ts`, `playwright.config.ts`
- `.cursor/rules/01-security.mdc`, `02-performance.mdc`, `03-user-experience.mdc`, `04-frontend-design.mdc`

## Görevler (TODO)
- [x] **9.1** **SM-2, Sınav ve Oyun Motoru Birim Testleri (`Vitest`):** İlk tekrar, ardışık `Easy` artışları, `Repeat` sıfırlaması, `easeFactor >= 1.3` alt sınırı, 1–3 kartlı küçük setlerde sınav çeldirici uyarlaması ve oyun anti-hile süre doğrulaması uç durumlarını test et.
- [x] **9.2** **Güvenlik, RBAC ve Uç Durum Testleri (`Vitest`):** `%PDF-` imzası taşımayan sahte dosya reddi, `> 20 MB` dosya sınırı, metinsiz/boş PDF uyarısı, `<source_context>` prompt injection girişimi, hız sınırı aşımı (`429`), IDOR (`403/404`) ve öğrenci rolüyle `/admin` erişim engeli testlerini yaz.
- [x] **9.3** **RAG & Studio Şema Doğrulama Testleri:** Hiçbir kaynak seçili değilken (`0 kaynak`) üretim engeli, kaynak dışı soruda halüsinasyonsuz yanıt ve 8 Studio Zod şemasının bozuk JSON karşısında güvenli hata yönetimini doğrula.
- [x] **9.4** **Uçtan Uca (E2E) Kullanıcı Akışı Testleri (`Playwright`):**
  1. Kayıt/Giriş → Klasör & Set oluşturma → `Flashcards` klavye ile çalışma & SM-2 puanlama → `Test` çözme/`Print test` → `Match` oyunu.
  2. Not Defteri oluşturma → Örnek ders PDF'i yükleme → Atıflı `[1]` özeti görüntüleme → `Studio`'dan tek tıkla Bilgi Kartı ve Zihin Haritası üretip çalışmaya geçme.
- [x] **9.5** **Erişilebilirlik (WCAG 2.2 AA) ve Mobil Duyarlılık Denetimi:** `360px` mobil, `768px` tablet ve `1440px` masaüstü görünümlerinde taşma, kontrast (`>= 4.5:1`), `aria-label` ve klavye gezintisi kontrollerini tamamla.
- [x] **9.6** **Performans ve Paket Boyutu Denetimi:** Prisma sorgularında N+1 kontrolü yap, ilk yükleme JS bütçesini (`< 115 KB`) doğrula ve denetim çıktısını `docs/TEST_VE_KALITE_RAPORU.md` dosyasına kaydet.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] `npm audit --audit-level=high` çıktısında kritik/yüksek açık yok ve tüm IDOR/RBAC/dosya yükleme negatif testleri başarılı mı?
### (ii) Performans ve Hız Kontrolü
- [x] Üretim derlemesinde ana rotalar `< 115 KB` JS bütçesi altında ve tüm ağır Studio/Oyun bileşenleri tembel yükleniyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Ağ hatası, boş PDF, sıfır seçili kaynak ve tek kartlı set gibi tüm uç durumlarda çökme yerine anlaşılır Türkçe yönlendirme mesajı gösteriliyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Mobil, tablet, masaüstü ve `@media print` görünümlerinde hizalama veya renk kontrast hatası sıfır mı?

## Bitti Tanımı (Definition of Done)
- [x] Tüm Vitest birim/entegrasyon ve Playwright E2E testleri `%100` başarıyla geçiyor; `docs/TEST_VE_KALITE_RAPORU.md` oluşturuldu ve GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-9.md` dosyalarını oku. Diğer faz dosyalarını okuma. Sistemdeki tüm modüller için birim, uç durum ve E2E testlerini **Görev 9.1**'den başlayarak sırayla uygula ve doğrula.

