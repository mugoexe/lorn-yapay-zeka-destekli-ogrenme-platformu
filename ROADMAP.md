# LORN V3 (`3.0.0-alpha.17`) • Geliştirme Durumu ve Yol Haritası

- **V3 Alfa Raporları Dizini (Alfa 1 – Alfa 17):** [`docs/alfa-raporlari/README.md`](./docs/alfa-raporlari/README.md)
- **Son İterasyon (Alfa 17):** [`docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA17.md`](./docs/alfa-raporlari/KAYNAK-DEFTERI-ALFA17.md)
- **Sınıf ve Çalışma Grubu Yetkileri:** [`docs/alfa-raporlari/YETKILER.md`](./docs/alfa-raporlari/YETKILER.md)
- **Türkçe Arama Karşılaştırması:** [`docs/alfa-raporlari/ARAMA.md`](./docs/alfa-raporlari/ARAMA.md)
- **V1 Temel 10 Faz Yol Haritası (Arşiv):** [`docs/alfa-raporlari/ROADMAP-V1.md`](./docs/alfa-raporlari/ROADMAP-V1.md)

---

## 1. Tamamlanan V3 Çekirdek İş Paketleri

1. **Bağımsız V3 Veri ve Çalışma Alanı (`Alfa 1`):** Yerel SQLite (`prisma/v3.db`), `3300` uygulama portu (`3310` izole E2E test portu) ve PostgreSQL 16 şema senkronizasyonu (`npm run db:pg:sync`) hazırlandı.
2. **Sunucu Sınavı, Yanlış Defteri ve Günlük Tur (`Alfa 1`):**
   - Oturum açmış öğrencinin sınavı sunucuda üretilir (`ExamSession`, 24 saat geçerli); mükerrer teslim aynı sonucu döndürür, çelişkili teslim reddedilir.
   - Her yeni SM-2 tekrarı `ReviewEvent` tablosunda tek veritabanı işleminde saklanır.
   - Kart ve soru türü bazında hatalar `Mistake` (**Yanlış Defteri**) tablosunda toplanır; [`/today`](./src/app/today/today.tsx) ekranı iki zamanı gelmiş karta bir açık hata (`2:1`) oranıyla günlük tur oluşturur.
3. **Fiziksel Kaynak Sayfası, Vurgulu Önizleme ve Gecikmeli Kontrol (`Alfa 2`, `Alfa 13`):**
   - Atıflar ve onaylı kartlar kaynak sürümü (`contentHash`), metin parçası ve fiziksel PDF sayfasıyla eşleşir; Poppler koordinatlarıyla ilgili ifade PDF sayfası üzerinde vurgulanır.
   - Yanlış veya *"Bilmiyorum"* yanıtları **48–96 saat** aralığında `Recheck` hatırlama kontrolüne girer; yardımsız ilk doğru yanıt kaydı kapatır.
4. **Rol, Sınıf ve Açık İçerik Moderasyon Sınırları (`Alfa 3`):**
   - Açık kayıt yalnızca `STUDENT` rolü oluşturur. Ders sınıflarını `INSTRUCTOR`/`ADMIN`, çalışma gruplarını ise tüm roller kurabilir.
   - Yönetici moderasyonu yalnızca herkese açık (`PUBLIC`) set ve defterleri kapsar; tüm işlemler `AuditLog` tablosuna yazılır.
5. **Hibrit Yerel RAG, OCR, Grafik/Tablo Analizi ve Türkçe MP3 (`Alfa 4–10`):**
   - Türkçe karakter/ek/eş anlamlı farkındalıklı BM25 + `EmbeddingGemma` hibrit arama, Tesseract OCR ve OpenCV eksen ölçekli PDF grafik okuyucu eklendi.
   - *Kısa, Detaylı, Akademik, Sınava Hazırlık* özet modları, kavram bağlantılı Zihin Haritası, Piper TTS (`tr_TR`) + FFmpeg MP3 podcast üretimi, kaynak kapsamı (`coverage`) denetimi ve gerekçeli Studio sınavları tamamlandı.
6. **Çoklu Belge Sentezi, Kişisel Alıştırma, Karma Sınav ve Hız Optimizasyonu (`Alfa 11–17`):**
   - 50+ kaynaklı defter sayfalama, *Bağlantılı Ders* özeti, 3–12 kaynak karşılaştırma, *"Bu alıntıyla çalış"* / *"Bu yanlışla çalış"* oturumları, eğitmen alternatif yanıt anahtarı ve Karma Studio Sınavı eklendi.
   - Yerel-öncelikli hibrit yürütme, şema doğrulamalı sınırlandırılmış araç çağırma, konu/biçim kısıtlı özet önbelleği, takip sorularında birim/adet koruyarak hesaplama ve canlı kanıt önizlemeli **Durdur** akışı devreye alındı (`244+` birim testi + Chromium E2E testleri geçti).

---

## 2. Mevcut Doğrulama Sınırları ve Açık Araştırma İşleri

- **Bağımsız Eğitmen ve Kör Veri Doğrulaması:** Geliştirme boyunca kullanılan 8 gerçek ders PDF'si ve yapay kontrol belgelerinin ötesinde, daha önce görülmemiş derslerle bağımsız eğitmenlerin kör değerlendirmesi ve gerçek öğrenci pilot ölçümleri açık araştırma adımlarıdır.
- **Üretim Dağıtım Doğrulaması:** PostgreSQL şeması SQLite şemasıyla tam senkronizedir; ancak canlı çok kullanıcılı PostgreSQL yük testi ve bulut/masaüstü paketlerinin V3 özellikleriyle (OCR/Piper/OpenCV yan araçları dahil) uçtan uca üretim provası ayrı doğrulanmalıdır.
