# Faz 3 — Bilgi Kartları (`Flashcards`), TTS Sesli Telaffuz, SM-2 Aralıklı Tekrar ve `Learn` Modu

**Durum:** `✅ Tamamlandı` | **Bağımlılık:** Faz 2

## Hedef
Quizlet çalışma ekranı referans görselindeki etkileşimli 3B bilgi kartı deneyimini, Web Speech API sesli telaffuz desteğini, 4 kademeli **SM-2 Aralıklı Tekrar** algoritmasını ve zayıf terimlere odaklanan adaptif **`Öğren (Learn)`** modunu geliştirmek.

## Bağlam (Sadece Bu Dosyaları Oku)
- `ROADMAP.md`
- `phases/faz-3.md`
- `prisma/schema.prisma`, `src/features/sets/`
- `docs/UI_UX_DESIGN_SPEC.md` (Bölüm 2.2)

## Görevler (TODO)
- [x] **3.1** `src/lib/sm2.ts` içinde saf ve deterministik **SM-2 Aralıklı Tekrar** motorunu yaz: `Repeat (≤5 dk)`, `Hard`, `Okay`, `Easy` seçimlerine göre yeni `easeFactor`, `intervalDays`, `repetitions` ve `nextReviewAt` değerlerini + buton altındaki dinamik süre etiketlerini hesapla.
- [x] **3.2** Çalışma ekranı üst barını (`/sets/[id]/study`) kodla: sol üstte çalışma modu değiştirici açılır menü (*Bilgi Kartları, Öğren, Test, Bloklar, Blast, Eşleştir, Ana Sayfa, Ara*), ortada ilerleme sayacı (`0 / N` + set başlığı), sağ üstte ayarlar (`⚙`) ve kapat (`✕`).
- [x] **3.3** 3B çevrilebilir (`rotateY`) merkezi **Bilgi Kartı (`FlashcardCanvas`)** bileşenini ve sağ üst köşedeki **Web Speech API (`TTS 🔊`)** sesli okuma kancasını (`useSpeechSynthesis`, desteklenmeyen tarayıcıda zarif yedeklemeli) oluştur.
- [x] **3.4** Kartın altındaki 4 kademeli aralıklı tekrar çubuğunu (`Tekrar Et ≤5 dk` | `Zor 2 hafta` | `İyi 2 ay` | `Kolay 4 ay`) `StudyProgress` tablosuna iyimser (`useOptimistic`) kayıt yapacak biçimde bağla.
- [x] **3.5** Tam klavye kısayol desteğini (`Space`: kartı çevir, `1–4`: SM-2 puanla, `S`: sesli oku, `ArrowLeft/Right`: gezin, `Esc`: çık) ve kısayol ipucu şeridini ekle.
- [x] **3.6** Adaptif **`Öğren (Learn)`** modunu (`/sets/[id]/learn`) geliştir: öğrencinin zorlandığı veya yanlış yanıtladığı kartları önceliklendiren çoktan seçmeli + yazılı karma ustalık döngüsü ve tur sonu ustalık özeti.
- [x] **3.7** Kullanıcı kütüphanesine "Bugün Tekrar Edilecek Kartlar" sayacını ve çalışma serisi (*streak*) istatistiğini ekle.

## 4 Temel İlke Kalite Kontrolü
### (i) Güvenlik Kontrolü
- [x] `StudyProgress` güncellemelerinde oturum doğrulaması, kart/set erişim yetkisi ve `.strict()` Zod puan aralığı (`0..3`) sunucuda denetleniyor mu?
### (ii) Performans ve Hız Kontrolü
- [x] Tekrar zamanı gelen kartlar `[userId, nextReviewAt]` indeksiyle tek sorguda çekiliyor ve kart geçişleri `< 16ms` istemci tepkisiyle gerçekleşiyor mu?
### (iii) Kullanıcı Deneyimi (UX) Kontrolü
- [x] Klavye kısayolları fareye dokunmadan tüm çalışma turunu tamamlamaya izin veriyor ve `aria-live="polite"` ekran okuyucu bildirimleri çalışıyor mu?
### (iv) Front-End Tasarım Kalitesi Kontrolü
- [x] 3B kart çevirme animasyonu 60fps akıcılığında çalışıyor, `prefers-reduced-motion` açıkken yumuşak opaklık geçişine düşüyor ve referans görseldeki koyu kart oranlarını koruyor mu?

## Bitti Tanımı (Definition of Done)
- [x] `sm2.ts` sınır değer birim testleri (ilk tekrar, yanlış cevap sıfırlaması, kolaylık katsayısı alt sınırı `1.3`) ve `Flashcards`/`Learn` akışları hatasız çalışıyor; GitHub'a push edildi.

## Yeni Sohbet Başlangıç Promptu
> `ROADMAP.md` ve `phases/faz-3.md` dosyalarını oku. Diğer faz dosyalarını okuma. `.cursor/rules/` kurallarına tam uyarak **Görev 3.1**'den başla ve Faz 3'ü sırayla tamamla.
