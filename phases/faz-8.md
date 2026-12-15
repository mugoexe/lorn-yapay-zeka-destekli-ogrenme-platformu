# Faz 8 — Sınıflar (`Classes`), Çalışma Grupları (`Study Groups`), Paylaşım, Bildirimler ve Yönetim/KVKK

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 2, Faz 6

## Hedef
Quizlet sol menüsündeki **`Sınıflar (Classes)`**, **`Çalışma Grupları (Study Groups)`** ve **`Bildirimler (Notifications)`** işbirliği modüllerini; davet bağlantısıyla set/not defteri paylaşma ve kopyalama (*clone*) akışını; `ADMIN` yönetim panelini ve KVKK veri taşınabilirliği haklarını tamamlamak.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-8.md`
- `prisma/schema.prisma`, `src/features/sets/`, `src/features/notebook-studio/`
- `.cursor/rules/01-security.mdc`, `03-user-experience.mdc`

## Görevler (TODO)
- [x] **8.1** **`Sınıflar (`/classes`)` ve `Çalışma Grupları (`/groups`)`:** Eğitmen veya öğrencilerin benzersiz davet koduyla sınıf/çalışma grubu oluşturmasını, üye katılımını/ayrılmasını ve sınıfa bilgi kartı seti veya AI Not Defteri atamasını geliştir.
- [x] **8.2** **Güvenli Bağlantı Paylaşımı ve Set Kopyalama (`Clone`):** `PUBLIC` veya `CLASS_ONLY` setlerin/not defterlerinin salt-okunur önizleme bağlantısını (`/share/[token]`) ve tek tıkla kullanıcının kendi kütüphanesine kopyalama (*Kütüphaneme Kopyala*) özelliğini kodla.
- [x] **8.3** **`Bildirimler (`/notifications`)` Merkezi:** Sınıfa yeni set/not defteri eklendiğinde, SM-2 günlük tekrar zamanı geldiğinde veya oyun rekoru kırıldığında okundu/okunmadı destekli bildirim akışı oluştur.
- [x] **8.4** **`ADMIN` Yönetim ve Kota Paneli (`/admin`):** Sadece `ADMIN` rolüne açık kullanıcı/rol yönetimi, paylaşılan açık içerik moderasyonu, günlük AI kullanım istatistikleri (`AiUsageLog`) ve güvenlik denetim kayıtları (`AuditLog`) ekranını geliştir.
- [x] **8.5** **Profil Ayarları ve KVKK Uyumu (`/settings`):** Kullanıcının tüm çalışma verilerini (setler, notlar, SM-2 ilerlemesi) JSON olarak dışa aktarma (*Veri Taşınabilirliği*) ve onaylı kalıcı hesap/veri silme (*Unutulma Hakkı*) uç noktalarını ekle.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] `/admin/**` rotaları ve aksiyonları sunucu tarafında sıkı `role === "ADMIN"` kontrolüyle korunuyor, paylaşım tokenları kriptografik olarak rastgele (`crypto.randomUUID` / `randomBytes`) üretiliyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Sınıf üye/set listeleri ve bildirim sayacı N+1 sorgu olmadan sayfalanmış (`take <= 30`) olarak okunuyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Davet kodu kopyalama, set klonlama ve bildirimleri "Tümünü okundu işaretle" aksiyonları anlık geri bildirim (`Toast` + `useOptimistic`) veriyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Sol kenar çubuğundaki *Çalışma Grupları*, *Sınıflar* ve okunmamış rozetli *Bildirimler* ekranları mevcut kütüphane tasarım sistemiyle birebir tutarlı mı?

## Bitti Tanımı (Definition of Done)
- [x] Sınıf/grup davet akışı, paylaşım/klonlama, bildirimler, `/admin` RBAC koruması ve KVKK dışa aktarma/silme testleri sıfır hatayla geçiyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-8.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 8.1**'den başla ve Faz 8'i sırayla tamamla.
