# LORN V3 — Alfa Geliştirme ve Deney Raporları Dizini

Bu dizin, **LORN V2.3** temelinden başlayarak **LORN V3 (`3.0.0-alpha.17`)** sürümüne ulaşan 17 mühendislik iterasyonunun teknik tasarım planlarını, doğrulama ölçütlerini ve karşılaştırmalı deney raporlarını içerir.

---

## 1. Kaynak Defteri ve Aktif Öğrenme İterasyonları (Alfa 1 – Alfa 17)

| Aşama | Odak Alanı ve Kazandırılan Yetenekler | Rapor / Plan Bağlantısı |
| :--- | :--- | :--- |
| **Alfa 1–2** | Sunucu taraflı 24 saatlik sınav oturumu (`ExamSession`), atomik tekrar günlüğü (`ReviewEvent`), Yanlış Defteri (`Mistake`), `/today` günlük tur ekranı, Türkçe arama karşılaştırması, taslak kart onayı, kişisel öğretmen ve 48–96 saat gecikmeli hatırlama kontrolü (`Recheck`) | [`ARAMA.md`](./ARAMA.md) · [`../../ROADMAP.md`](../../ROADMAP.md) |
| **Alfa 3** | Ders sınıfı (`INSTRUCTOR`/`ADMIN`) ve öğrenci çalışma grubu yetki ayrımı, kayıt rol kilidi ve açık içerik (`PUBLIC`) moderasyon sınırları | [`YETKILER.md`](./YETKILER.md) |
| **Alfa 4** | Yerel `Qwen 2.5` + `EmbeddingGemma` hibrit yeniden sıralama, satır bazlı atıf/sayı/olumsuzluk denetimi, bölüm örneklemeli özet ve Poppler + Tesseract Türkçe/İngilizce OCR | [`KAYNAK-DEFTERI.md`](./KAYNAK-DEFTERI.md) |
| **Alfa 5** | İki kaynak arası sayısal karşılaştırma, kullanıcıya özel sohbet bağlamı, tablo/sütun grafik analizi, iki sesli Türkçe MP3 üretimi ve hata duyarlı uyarlanabilir öğretmen | [`KAYNAK-DEFTERI-ALFA5.md`](./KAYNAK-DEFTERI-ALFA5.md) |
| **Alfa 6** | OpenCV/NumPy eksen ölçekli PDF grafik okuma (sütun, çizgi, pasta), yerel Türkçe Piper ONNX (`tr_TR`) seslendirme ve 12 konulu kalıcı sohbet hafızası | [`KAYNAK-DEFTERI-ALFA6.md`](./KAYNAK-DEFTERI-ALFA6.md) |
| **Alfa 7** | Türkçe niyet yönlendirme (özet / karşılaştırma / açıklama / kısa soru), tam kaynak bölüm taraması, slayt gürültü temizliği ve `Qwen 2.5 7B` destekli kaynaklı ders anlatımı | [`KAYNAK-DEFTERI-ALFA7.md`](./KAYNAK-DEFTERI-ALFA7.md) |
| **Alfa 8** | Dört özet modu (*Kısa, Detaylı, Akademik, Sınava Hazırlık*), sayfa kanıtlı bilgi kartları, kavramlar arası yönlü Zihin Haritası bağlantıları ve teknik kısaltma telaffuzlu MP3 podcast | [`KAYNAK-DEFTERI-ALFA8.md`](./KAYNAK-DEFTERI-ALFA8.md) |
| **Alfa 9** | Çok farklı ders PDF'lerinde (YZ, Fizik, İstatistik — 344 sayfa) 80/80 kalite kontrolü geçen akademik sentez ve etkileşimli soru-cevap podcast akışı | [`KAYNAK-DEFTERI-ALFA9.md`](./KAYNAK-DEFTERI-ALFA9.md) |
| **Alfa 10** | Model öncesi Türkçe kanıt kontrolü, çoklu PDF kaynak kapsamı denetimi (`coverage`), dengeli belge dağılımı ve şık bazlı gerekçeli Studio sınavları | [`KAYNAK-DEFTERI-ALFA10.md`](./KAYNAK-DEFTERI-ALFA10.md) |
| **Alfa 11** | 50+ kaynaklı defter ve Studio geçmişi sayfalama, *Bağlantılı Ders* özeti, 3–12 kaynak karşılaştırma, kalıcı hızlı sınav oturumu ve yanlışı SM-2 tekrar planına bağlama | [`KAYNAK-DEFTERI-ALFA11.md`](./KAYNAK-DEFTERI-ALFA11.md) · [Plan](./KAYNAK-DEFTERI-ALFA11-PLAN.md) |
| **Alfa 12** | Çok satırlı PDF birleştirme, soru kökünde şık sızıntısı engelleme (`0/360`), açık eksik-kanıt bildirimi ve çoklu derste ortak kavram eşleştirme | [`KAYNAK-DEFTERI-ALFA12.md`](./KAYNAK-DEFTERI-ALFA12.md) |
| **Alfa 13** | Poppler sözcük koordinatlarıyla **fiziksel PDF sayfası üzerinde sarı cümle vurgusu**, tablo Z-puanı/ranj/ortalama hesabı ve *"Bu alıntıyla çalış · 3 soru"* kişisel alıştırma modülü | [`KAYNAK-DEFTERI-ALFA13.md`](./KAYNAK-DEFTERI-ALFA13.md) · [Plan](./KAYNAK-DEFTERI-ALFA13-PLAN.md) |
| **Alfa 14** | Koşul/istisna ve olumsuzluk denetimi, belgeler arası tarih/veri çelişkilerini ayrı kanıtlarla sunma, *"Bu yanlışla çalış"* akışı ve eğitmen alternatif yanıt anahtarı | [`KAYNAK-DEFTERI-ALFA14.md`](./KAYNAK-DEFTERI-ALFA14.md) · [Plan](./KAYNAK-DEFTERI-ALFA14-PLAN.md) |
| **Alfa 15** | Türkçe alt-istek çözümleme, ortak sayısal tablo motoru (oran, ağırlıklı ortalama, birim maliyet), şema doğrulamalı sınırlandırılmış araç çağırma ve Karma Studio Sınavı | [`KAYNAK-DEFTERI-ALFA15.md`](./KAYNAK-DEFTERI-ALFA15.md) · [Plan](./KAYNAK-DEFTERI-ALFA15-PLAN.md) |
| **Alfa 16** | Yerel-öncelikli hibrit yürütme ile günlük kaynak sorularında gereksiz LLM çağrılarını kaldırma (`81,3 sn → 0,79 sn`), işlem/çağrı izleme detayı ve kota koruma | [`KAYNAK-DEFTERI-ALFA16.md`](./KAYNAK-DEFTERI-ALFA16.md) |
| **Alfa 17** | Konu ve biçim kısıtlı özet + ayrıştırılmış önbellek, eksik yanıt denetimi ve tıklanabilir karşılaştırma tabloları, iki belgeden ortak ilke çıkarımı, takip sorularında birim/adet koruyarak hesaplama (`42,9 sn → 3,0 sn`, `20/20`) ve canlı kanıt önizlemeli **Durdur** akışı | [`KAYNAK-DEFTERI-ALFA17.md`](./KAYNAK-DEFTERI-ALFA17.md) · [Plan](./KAYNAK-DEFTERI-ALFA17-PLAN.md) |

---

## 2. Önceki Sürüm Arşiv Belgeleri (V1 & V2)

- [`README-V2.md`](./README-V2.md) — LORN V2 (`2.3.0`) kapak ve mimari özeti
- [`V2.md`](./V2.md) — LORN V2.2 / V2.3 gelişim paneli, XP/rozet, AI koç ve performans ölçüm notları
- [`ROADMAP-V1.md`](./ROADMAP-V1.md) — LORN V1 (Faz 1 – Faz 10) tamamlanmış temel yol haritası
