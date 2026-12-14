# Faz 5 — Oyunlaştırılmış Öğrenme Modları (`Match`, `Blocks`, `Blast`), Seri Takibi ve Liderlik Tablosu

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 3

## Hedef
Sol menüdeki **`Oyunlar (Games)`** merkezini ve çalışma modu seçicisindeki **`Eşleştir (Match)`**, **`Bloklar (Blocks)`** ve **`Blast`** oyunlaştırılmış pekiştirme modlarını, kişisel rekor/liderlik tablosunu ve günlük çalışma serisi (*streak*) motivasyon sistemini geliştirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-5.md`
- `src/features/sets/`, `prisma/schema.prisma`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.1 & 2.2)

## Görevler (TODO)
- [x] **5.1** Oyun skorları ve çalışma serileri için `GameScore` veri modelini/aksiyonlarını (`userId`, `setId`, `mode`, `score`, `durationMs`, `createdAt`) ve anti-hile süre/puan doğrulama şemasını oluştur.
- [x] **5.2** **`Eşleştir (Match)`** modunu (`/sets/[id]/match`) kodla: ekrana dağılan terim ve tanım kartlarını milisaniye hassasiyetli kronometreye karşı eşleştirme, doğru eşleşmede yeşil kaybolma, yanlışta kırmızı sarsıntı (`+1 sn` ceza) ve tur sonu rekor sıralaması.
- [x] **5.3** **`Blast`** refleks oyununu (`/sets/[id]/blast`) geliştir: üstte sorulan terime karşılık hareket eden hedefler arasından doğru tanımı süre dolmadan vurma, kombo çarpanı, can sistemi ve klavye/dokunmatik kontrolü.
- [x] **5.4** **`Bloklar (Blocks)`** bulmaca oyununu (`/sets/[id]/blocks`) geliştir: soruları doğru yanıtlayarak kazanılan blok parçalarını ızgaraya yerleştirip satır/sütun temizleme ve yüksek skor takibi.
- [x] **5.5** Sol menüdeki **`Oyunlar (`/games`)`** vitrin ekranını oluştur: son çalışılan setlerle tek tıkla `Match`, `Blocks` veya `Blast` başlatma, set bazlı **Liderlik Tablosu (Top 10)** ve günlük çalışma serisi (*Streak*) + başarı rozetleri özeti.
- [x] **5.6** Tüm oyun bileşenlerini `next/dynamic` ile tembel yüklemeli (*lazy-loaded*) yap ve ses efektleri aç/kapat + `prefers-reduced-motion` uyumluluğunu ekle.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] Sunucuya gönderilen oyun skorları ve tamamlama süreleri fiziksel alt sınır (`durationMs >= minPossibleMs`) ve `.strict()` Zod şemasıyla doğrulanıyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] `Blocks` ve `Blast` oyun döngüleri ana paket boyutunu şişirmeden `next/dynamic` ile yükleniyor ve ekrandan çıkıldığında tüm `requestAnimationFrame` / zamanlayıcılar temizleniyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Oyunlar hem masaüstü klavye/fare hem de mobil dokunmatik (`>= 44x44px` hedef) ekranlarda takılmadan oynanabiliyor ve duraklat (`Esc` / `P`) desteği sunuyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] Sayaçlarda `tabular-nums` tipografisi kullanılıyor ve oyun ekranları LORN koyu uzay laciverti (`#0A092D` / `#4255FF`) estetiğiyle bütünlük sağlıyor mu?

## Bitti Tanımı (Definition of Done)
- [x] `Match`, `Blocks`, `Blast` oyun modları, `/games` merkezi ve liderlik tablosu sıfır bellek sızıntısı ve hatasız testlerle çalışıyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-5.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 5.1**'den başla ve Faz 5'i sırayla tamamla.
