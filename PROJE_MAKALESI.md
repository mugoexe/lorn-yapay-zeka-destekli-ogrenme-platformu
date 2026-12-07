# LORN: Kaynak Temelli Belge Sentezi ile Aktif Hatırlama ve Aralıklı Tekrarı Birleştiren Yapay Zekâ Destekli Öğrenme Platformu

**Yazar:** Muharrem Ünal  
**Kurum:** Bartın Üniversitesi, Bartın Meslek Yüksekokulu, Elektronik ve Otomasyon Bölümü  
**Danışman:** Öğr. Gör. Celal DEMİR  
**Proje Deposu:** [https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu)

---

## Özet (Abstract)

Dijital çağda öğrencilerin ve yaşam boyu öğrenen bireylerin karşılaştığı temel sorun bilgiye erişememek değil; yüzlerce sayfalık PDF ders notları, makaleler ve teknik dokümanlar arasında boğularak öğrendiklerini kısa sürede unutmalarıdır. Günümüzde belge özetleme araçları (ör. *Google NotebookLM*) kaynakları anlamlandırma aşamasında güçlü kalırken bilginin uzun süreli hafızaya aktarılmasını sağlayan aktif alıştırma araçlarından yoksundur. Buna karşılık bilgi kartı ve test platformları (ör. *Quizlet*) aktif hatırlama (*Active Recall*) ve aralıklı tekrar (*Spaced Repetition*) konusunda başarılı olsa da kapsamlı PDF kaynaklarından doğrulanabilir, atıflı içerik sentezleme yeteneğini bütüncül bir stüdyo yapısında sunmamaktadır. **LORN**, Google NotebookLM'in çok kaynaklı PDF analizi, satır içi referanslı özet çıkarma ve çok formatlı içerik stüdyosu (**Studio**) yetenekleri ile Quizlet'in tüm aktif çalışma, oyunlaştırma, özelleştirilebilir test ve aralıklı tekrar özelliklerini tek bir modern platformda birleştirmektedir. Bu makalede LORN platformunun çözdüğü temel problemler, katmanlı çözüm mimarisi, hedef kitlesi ve sağladığı pedagojik/operasyonel kazanımlar ayrıntılı olarak ortaya konulmaktadır.

**Anahtar Kelimeler:** *Yapay Zekâ Destekli Öğrenme, RAG (Retrieval-Augmented Generation), PDF Özetleme, Aktif Hatırlama (Active Recall), Aralıklı Tekrar (SM-2), Bilgi Kartları (Flashcards), Eğitim Teknolojileri (EdTech).*

---

## 1. Giriş

Bilişsel psikoloji araştırmaları, kalıcı öğrenmenin iki temel aşamadan oluştuğunu göstermektedir:
1. **Anlama ve Sentezleme (Comprehension & Synthesis):** Ham ve yoğun ders materyallerinin yapılandırılması, ana kavramların çıkarılması ve birbirleriyle ilişkilendirilmesi.
2. **Aktif Hatırlama ve Aralıklı Pekiştirme (Active Recall & Spaced Repetition):** Öğrenilen bilginin belirli zaman aralıklarıyla zihinden geri çağrılarak kısa süreli hafızadan uzun süreli hafızaya kodlanması.

Mevcut eğitim yazılımları bu iki aşamayı birbirinden kopuk olarak ele almaktadır. **LORN**, öğrencinin ders PDF'ini yüklediği andan sınav sabahı tüm kavramlarda ustalaştığı ana kadar geçen süreci tek bir kesintisiz çalışma akışında birleştirmek üzere tasarlanmıştır.

---

## 2. Problemin Tanımı

Geleneksel çalışma yöntemleri ve mevcut dijital öğrenme araçları incelendiğinde, öğrenme verimliliğini düşüren **beş temel problem** tespit edilmiştir:

### 2.1 Pasif Tüketim Tuzağı ve Unutma Eğrisi (Ebbinghaus Forgetting Curve)
Öğrencilerin büyük çoğunluğu PDF ders notlarını, sunumları ve ders kitaplarını tekrar tekrar okuyarak veya metinlerin altını çizerek çalışmaktadır. Hermann Ebbinghaus'un *Unutma Eğrisi* modeline göre, aktif geri çağırma ve aralıklı tekrar uygulanmayan pasif okumalar sonucunda öğrenilen bilgilerin **%50 ila %70'i ilk 24–48 saat içinde** unutulmaktadır. PDF özetleme araçları metni kısaltmakta, ancak özeti okuyan öğrenci yine pasif tüketici konumunda kalmaktadır.

### 2.2 Araç Parçalanması (Tool Fragmentation) ve Bağlam Kaybı
Bir öğrencinin eksiksiz bir çalışma döngüsü kurabilmesi için bugün birden fazla platform arasında sürekli geçiş yapması gerekmektedir:
- PDF yükleyip özet çıkarmak ve soru sormak için bir yapay zekâ not defteri (*NotebookLM* vb.),
- Çıkan özetlerden kelime/kavram kartı oluşturmak ve test çözmek için ayrı bir platform (*Quizlet*, *Anki* vb.),
- Kavram haritası veya çalışma raporu çıkarmak için üçüncü bir araç.

Bu parçalanmış yapı, çalışma odağını dağıtmakta; üretilen bir bilgi kartının veya test sorusunun **hangi PDF dosyasının hangi sayfasından türetildiği** bilgisinin (bağlamın) tamamen kaybolmasına yol açmaktadır.

### 2.3 Manuel Materyal Hazırlamanın Yüksek Zaman Maliyeti
Quizlet benzeri aktif öğrenme platformlarında 80–100 sayfalık bir ders PDF'inden nitelikli bilgi kartı seti ve deneme testi hazırlamak, saatler süren manuel okuma ve kopyala-yapıştır işlemi gerektirir. Sınav dönemlerinde zaman baskısı yaşayan öğrenciler, enerjilerinin büyük bölümünü **çalışmak yerine materyal hazırlamaya** harcamakta ya da süreci yarıda bırakmaktadır.

### 2.4 Genel Amaçlı Yapay Zekâlarda Halüsinasyon ve Müfredat Dışı Yanıt Sorunu
Standart sohbet tabanlı yapay zekâ araçlarına ders konusu sorulduğunda, model öğrencinin ders sorumlusunun anlattığı müfredat sınırları dışına çıkabilmekte veya gerçek dışı bilgiler (*halüsinasyon*) üretebilmektedir. Akademik ve teknik derslerde (mühendislik, tıp, hukuk, otomasyon vb.) kaynağa dayanmayan ve satır içi referansla doğrulanamayan bir özet, öğrenciyi sınavda doğrudan hataya sürüklemektedir.

### 2.5 Tek Tip Öğrenme Materyalinin Bireysel Farklılıkları Karşılayamaması
Her bireyin bilişsel öğrenme kanalı farklıdır. Bazı öğrenciler işitsel anlatımla (*Sesli Özet / Telaffuz*), bazıları görsel şemalarla (*Zihin Haritası / İnfografik*), bazıları rekabetçi oyunlaştırmayla (*Match / Blocks / Blast*), bazıları ise gerçek sınav simülasyonlarıyla (*Çoktan Seçmeli / Yazılı Test*) daha hızlı öğrenir. Mevcut platformlar bu formatların tamamını aynı kaynak havuzundan üretememektedir.

---

## 3. Çözüm Mimarisi

**LORN**, yukarıda tanımlanan beş temel problemi ortadan kaldırmak için **Kaynak Temelli Yapay Zekâ Not Defteri (RAG Notebook & Studio)** ile **Aktif Öğrenme ve Aralıklı Tekrar Motorunu (Quizlet Ekosistemi)** tek bir veritabanı ve kullanıcı deneyimi katmanında birleştirir.

### 3.1 Uçtan Uca Öğrenme Döngüsü ve Sistem Mimarisi

Aşağıdaki diyagram, LORN'un PDF kaynağından kalıcı öğrenmeye uzanan bütünsel çözüm mimarisini göstermektedir:

```mermaid
flowchart LR
    subgraph Phase1["1. Kaynak ve Anlama Katmanı (NotebookLM Yaklaşımı)"]
        A["Çoklu Kaynak Yükleme\n(PDF, DOCX, TXT, Web)"] --> B["Metin Ayrıştırma,\nAnlamsal Parçalama & Vektörleme"]
        B --> C["Satır İçi Atıflı ([1], [2])\nDers Özeti & RAG Sohbet"]
    end

    subgraph Phase2["2. Üretken Dönüşüm Köprüsü (LORN Studio)"]
        C --> D{"Tek Tıkla\nStudio Üretimi"}
        D --> E1["Bilgi Kartı Seti"]
        D --> E2["Özelleştirilebilir Test"]
        D --> E3["Sesli & Videolu Özet"]
        D --> E4["Zihin Haritası, Slayt\nRapor & İnfografik"]
    end

    subgraph Phase3["3. Aktif Hatırlama ve Kalıcılık Katmanı (Quizlet Yaklaşımı)"]
        E1 --> F["Bilgi Kartları + Sesli Telaffuz\n& Adaptif Öğren (Learn) Modu"]
        E1 --> G["Oyunlaştırma Modları\n(Match, Blocks, Blast)"]
        E2 --> H["Çoklu Soru Tipli Sınav\n& Yazdırılabilir Test (PDF)"]
        F --> I["SM-2 Aralıklı Tekrar\n(Tekrar Et / Zor / İyi / Kolay)"]
    end
```

### 3.2 Katmanlı Yazılım Mimarisi

Sistem; güvenlik, hız ve ölçeklenebilirliği garanti altına almak üzere dört ana teknik katmandan oluşur:

```mermaid
flowchart TD
    Client["İstemci Katmanı (Koyu Tema Web / Mobil Uyumlu PWA / Web Speech API)"]

    subgraph Frontend["Sunum ve Deneyim Katmanı"]
        UI_Lib["Kütüphane, Klasör, Sınıf & Global Arama"]
        UI_Note["3 Sütunlu AI Not Defteri (Kaynaklar | Atıflı Özet & Sohbet | Studio)"]
        UI_Study["Çalışma & Oyun Ekranları (Flashcards, Learn, Match, Blocks, Blast)"]
        UI_Test["Test Yapılandırma Modalı, Sınav Arayüzü & Yazdırma Motoru"]
    end

    subgraph Backend["Uygulama, Güvenlik ve İş Mantığı Katmanı"]
        Sec["Kimlik Doğrulama, RBAC, IDOR Koruması & Hız Sınırlandırma"]
        Parser["Güvenli Belge İşleyici (PDF Okuma, Temizleme & Parçalama)"]
        RAG["RAG & Kaynak Atıf Motoru (Seçili Kaynak Filtreli Sentez)"]
        Gen["Yapılandırılmış JSON İçerik Üretici (Zod Şema Doğrulamalı)"]
        SRS["SM-2 Aralıklı Tekrar & Adaptif Ustalık Hesaplayıcı"]
    end

    subgraph Data["Veri ve Altyapı Katmanı"]
        DB[("İlişkisel Veritabanı & Vektör İndeksi")]
        Cache[("Önbellek & Görev Kuyruğu")]
        Files[("İzole Belge Depolama")]
        AI["LLM & Embedding Servis Soyutlaması"]
    end

    Client --> Frontend
    Frontend --> Sec
    Sec --> Parser
    Sec --> RAG
    Sec --> Gen
    Sec --> SRS
    Parser --> Files
    Parser --> AI
    Parser --> DB
    RAG --> DB
    RAG --> AI
    RAG --> Cache
    Gen --> AI
    Gen --> DB
    SRS --> DB
```

### 3.3 Platformun Çekirdek Modülleri ve Tasarım Özellikleri

#### Modül 1: Kişisel Kütüphane, Sınıf ve Organizasyon Merkezi (`Library`)
- **Yapısal Organizasyon:** Kullanıcılar içeriklerini *Bilgi Kartları (Flashcards)*, *Kaynak Defterleri (Notebooks)*, *Etkinlikler (Activities)*, *Sınıflar (Classes)*, *Klasörler (Folders)* ve *Deneme Testleri (Practice Tests)* sekmeleri altında düzenli bir hiyerarşide yönetir.
- **Sabitlenen Klasörler ve Çalışma Grupları:** Sık çalışılan dersler sol menüye sabitlenebilir; sınıf ve çalışma grupları aracılığıyla setler akranlarla paylaşılabilir.
- **Global Arama ve `Ask LORN ✨` Asistanı:** Üst bardaki arama motoru tüm kartlar ve PDF özetleri içinde anlık arama yaparken, alt merkezdeki yüzen **`Ask LORN ✨`** asistanı öğrenciye her ekranda Sokratik ipuçları sunar.

#### Modül 2: Çok Kaynaklı PDF Not Defteri ve Atıflı RAG Motoru (`3 Sütunlu Notebook`)
Google NotebookLM çalışma disiplinini temel alan üç sütunlu üretken çalışma ekranıdır:
1. **Sol Sütun (`Kaynaklar`):** Öğrenci dersine ait birden fazla PDF dosyasını, ders notunu veya web kaynağını yükler. Her kaynağın yanındaki onay kutuları (*Tümünü seç* veya tekil seçim) sayesinde yapay zekânın **yalnızca seçili kaynakları** referans alması sağlanır.
2. **Orta Sütun (`Atıflı Sentez ve Sohbet`):** Yapay zekâ, seçili PDF'lerden başlıklandırılmış, formül ve kavram açıklamalı ders özetleri çıkarır. Üretilen her bilginin yanında **satır içi kaynak atıf numarası (`[1]`, `[2]` vb.)** yer alır; kullanıcı numaraya tıkladığında PDF'teki orijinal paragrafı görerek bilginin doğruluğunu teyit eder. Beğenilen yanıtlar tek tıkla **`Notlara kaydet`** butonuyla kalıcı ders notuna dönüştürülür.
3. **Sağ Sütun (`Studio` Dönüşüm Paneli):** Seçili PDF kaynaklarından tek tıkla aşağıdaki sekiz farklı öğrenme çıktısını üretir:
   - **Bilgi Kartları:** Kaynaktaki kritik terim, tanım ve formülleri otomatik olarak bilgi kartı setine dönüştürür ve çalışma modlarına bağlar.
   - **Test:** Kaynak içeriğinden çoklu soru tiplerinde deneme sınavı üretir.
   - **Sesli Özet:** Ders konusunu dinleyerek tekrar etmek isteyenler için sesli anlatım özeti oluşturur.
   - **Zihin Haritası:** Kavramlar arası hiyerarşiyi ve neden-sonuç ilişkilerini görsel ağ yapısında sunar.
   - **Slayt Sunusu, Videolu Özet, Raporlar ve İnfografik:** Konunun farklı derinlik ve görsellik seviyelerinde çalışma kılavuzlarını üretir.

#### Modül 3: Çoklu Çalışma Modları, Oyunlaştırma ve Aralıklı Tekrar (`Study & SM-2`)
- **Etkileşimli Bilgi Kartları (`Flashcards`):** Koyu uzay laciverti (`#0A092D` / `#2E3856`) odak arayüzünde 3B kart çevirme animasyonu ve yerleşik **Sesli Telaffuz (TTS 🔊)** desteği sunar.
- **Aralıklı Tekrar Derecelendirmesi:** Kart çevrildiğinde ekranın alt kısmında dört kademeli hafıza değerlendirme çubuğu belirir:
  - **Tekrar Et (`Repeat`)** — `≤ 5 dk` içinde yeniden sorulur.
  - **Zor (`Hard`)** — Kısa aralıklı tekrar planlanır (ör. `2 hafta` / dinamik katsayı).
  - **İyi (`Okay`)** — Orta vadeli tekrar planlanır (ör. `2 ay` / dinamik katsayı).
  - **Kolay (`Easy`)** — Uzun vadeli tekrar planlanır (ör. `4 ay` / dinamik katsayı).
- **Adaptif Öğren (`Learn`) Modu:** Kullanıcının hata yaptığı kavramların ağırlığını artırarak tam ustalık sağlanana kadar kişiselleştirilmiş çalışma turu yürütür.
- **Oyunlaştırma Modları (`Match`, `Blocks`, `Blast`):** Zamana karşı terim-tanım eşleştirme ve refleks tabanlı mini oyunlarla ders çalışmayı sıkıcı olmaktan çıkarıp rekabetçi ve akıcı hale getirir.

#### Modül 4: Özelleştirilebilir Akıllı Sınav Motoru (`Test Engine`)
- **Esnek Test Kurulum Modalı (`Set up your test`):** Öğrenci teste başlamadan önce soru sayısını, cevaplama yönünü (*Terim, Tanım veya Her İkisi*) ve dahil edilecek soru tiplerini anahtarlarla (toggle) belirler:
  - **Doğru / Yanlış (`True/False`)**
  - **Çoktan Seçmeli (`Multiple Choice` — 2x2 seçenek ızgarası)**
  - **Eşleştirme (`Matching`)**
  - **Yazılı (`Written` — Yapay zekâ destekli anlamsal yanıt değerlendirme)**
- **Odaklı Sınav Deneyimi ve Yazdırma:** Sol kenardaki soru gezinti listesiyle sorular arasında hızlı geçiş yapılır, rastgele şık işaretlemeyi önlemek için **`Bilmiyorum` (`Don't know?`)** seçeneği sunulur ve **`Testi Yazdır` (`Print test`)** özelliğiyle sınavlar kağıt/PDF formatında dışa aktarılabilir.

### 3.4 Temel Mühendislik ve Kalite İlkeleri
Çözüm mimarisi geliştirme boyunca dört vazgeçilmez mühendislik ilkesini önceler:
1. **Güvenlik:** Girdi şema doğrulaması (Zod), rol ve kaynak sahipliği denetimi (RBAC & IDOR koruması), PDF yüklemelerinde dosya imzası (*magic-byte*) kontrolü, yüklenen belge metinlerinin sistem komutlarından izole edilmesi (*Prompt Injection* koruması), hız sınırlandırma (*Rate Limiting*) ve KVKK uyumu.
2. **Performans ve Hız:** Büyük PDF dosyalarının arayüzü kilitlemeden asenkron işlenmesi, aynı kaynak özetleri için önbellekleme (*caching*), aralıklı tekrar sorgularında bileşik veritabanı indeksleri ve düşük istemci JavaScript yükü.
3. **Kullanıcı Deneyimi (UX):** PDF'ten karta sıfır sürtünmeli tek tık geçiş, klavye kısayolları (`Space` ile çevir, `1-4` ile derecelendir), gecikmesiz iyimser arayüz güncellemeleri ve her ekranda tutarlı *Yükleniyor / Boş / Hata* durum yönetimi.
4. **Front-End Tasarım Kalitesi:** Göz yormayan koyu tema kontrast hiyerarşisi, geniş ekranlarda ergonomik 3 sütunlu stüdyo yerleşimi, mobil cihazlarda duyarlı (*responsive*) kart/test deneyimi ve erişilebilirlik standartlarına uyum.

---

## 4. Hedef Kitle

LORN, yoğun bilgi içeren dokümanları kısa sürede anlayıp kalıcı olarak öğrenmek zorunda olan geniş ama net tanımlanmış kullanıcı gruplarına hitap etmektedir:

| Hedef Kitle Segmenti | Temel İhtiyaç ve Sorun Alanı | LORN'un Sunduğu Doğrudan Çözüm |
| :--- | :--- | :--- |
| **1. Üniversite ve Meslek Yüksekokulu Öğrencileri** *(Birincil Kitle)* | Haftalık yüzlerce sayfalık ders PDF'i, teknik slaytlar, laboratuvar föyleri ve vize/final sınav yoğunluğu | Ders PDF'lerini tek defterde toplayıp atıflı özet çıkarma; tek tıkla bilgi kartı ve deneme testi üreterek sınavlara hazırlanma |
| **2. Merkezi Sınav Adayları (YKS, KPSS, DGS, ALES, TUS)** | Geniş müfredat kapsamı, yüksek kavram yoğunluğu ve aylar süren hazırlıkta eski konuların unutulması | SM-2 aralıklı tekrar algoritmasıyla unutma eğrisini kırma; *Learn* ve özelleştirilebilir *Test* modlarıyla konu eksiklerini kapatma |
| **3. Yabancı Dil Öğrenenler (YDS, YÖKDİL, IELTS, TOEFL)** | Kelime ezberi, doğru telaffuz ihtiyacı ve okuma parçalarından bağlamsal kelime çıkarma zorluğu | Makale/PDF'lerden otomatik kelime seti üretimi, **TTS sesli telaffuz (🔊)** ve *Match / Blast* oyunlarıyla hızlı kelime pekiştirme |
| **4. Akademisyenler, Öğretmenler ve Eğitmenler** | Ders materyallerinden her hafta ölçme-değerlendirme sınavı, çalışma rehberi ve sınıf etkinliği hazırlama yükü | Ders notu PDF'inden saniyeler içinde çoklu tipte sınav üretme, **`Print test`** ile kağıt/PDF çıktısı alma ve sınıfla set paylaşma |
| **5. Yaşam Boyu Öğrenenler ve Profesyoneller** | Sertifika sınavları, kurumsal kılavuzlar ve teknik dokümantasyonu iş temposu içinde hızlıca özümseme | *Sesli Özet*, *Zihin Haritası* ve *Raporlar* ile yolda veya molalarda çok formatlı mikro öğrenme |

---

## 5. Kazanımlar ve Beklenen Etkiler

LORN platformunun devreye alınmasıyla kullanıcılar ve eğitim ekosistemi açısından elde edilecek temel kazanımlar dört boyutta toplanmaktadır:

### 5.1 Bilişsel ve Pedagojik Kazanımlar
- **Uzun Süreli Hafıza Kalıcılığı:** Pasif PDF okuma alışkanlığını, bilimsel olarak kanıtlanmış *Aktif Hatırlama (Active Recall)* ve *Aralıklı Tekrar (Spaced Repetition)* döngüsüne dönüştürerek bilgi kalıcılığını önemli ölçüde artırır.
- **Çok Duyulu (Multimodal) Öğrenme Desteği:** Aynı ders kaynağını metin özeti, görsel zihin haritası, işitsel telaffuz/sesli özet, etkileşimli bilgi kartı ve oyunlaştırılmış eşleştirme formatlarında sunarak farklı öğrenme stillerini kapsar.
- **Üstbilişsel Farkındalık (Metacognition):** Test modundaki *Bilmiyorum (`Don't know?`)* seçeneği ve aralıklı tekrar zorluk derecelendirmeleri sayesinde öğrenci hangi konuyu gerçekten bildiğini, hangisinde eksik olduğunu net olarak görür.

### 5.2 Zaman ve Verimlilik Kazanımları
- **Materyal Hazırlama Süresinde Radikal Düşüş:** 50–100 sayfalık bir ders PDF'inden özet, bilgi kartı seti ve deneme testi hazırlamak için harcanan **3–4 saatlik manuel mesaiyi saniyelere** indirir.
- **Tek Platform Bütünlüğü:** Belge okuma, yapay zekâyla soru-cevap yapma, zihin haritası inceleme, kart ezberleme ve test çözme adımlarını tek çalışma alanında birleştirerek bağlam değiştirme (*context-switching*) kaybını sıfırlar.

### 5.3 Akademik Güvenilirlik ve Doğrulanabilirlik Kazanımları
- **Halüsinasyonsuz ve Kaynak Atıflı Öğrenme:** RAG mimarisi yalnızca öğrencinin seçtiği ders kaynaklarına sadık kalır ve üretilen her özet maddesini satır içi referanslarla (`[1]`, `[2]`) orijinal PDF sayfasına bağlar. Böylece öğrenci ve eğitmen üretilen içeriğe tam güven duyar.

### 5.4 Eğitmen ve Sınıf İçi Etkileşim Kazanımları
- **Hızlı Ölçme-Değerlendirme:** Eğitmenler kendi ders notlarından dakikalar içinde hem dijital hem de **`Print test`** özelliğiyle basılı sınav kağıtları üretebilir; sınıf klasörleri üzerinden öğrencilerine doğrulanmış çalışma setleri dağıtabilir.

---

## 6. Mevcut Yaklaşımlarla Karşılaştırmalı Analiz

Aşağıdaki tablo, LORN'un mevcut popüler platformlara kıyasla sunduğu birleşik değer önerisini özetlemektedir:

| Özellik / Yetenek | Geleneksel PDF Okuma | Quizlet | Google NotebookLM | **LORN (Önerilen Platform)** |
| :--- | :---: | :---: | :---: | :---: |
| Çoklu PDF Yükleme ve Aktif Kaynak Seçimi | ❌ | Kısıtlı | ✅ | **✅ Tam Destek (3 Sütunlu Stüdyo)** |
| Satır İçi Kaynak Atıflı (`[1]`) Halüsinasyonsuz Özet & RAG Sohbet | ❌ | ❌ | ✅ | **✅ Tam Destek** |
| Zihin Haritası, Sesli Özet, Rapor ve Slayt Stüdyosu | ❌ | ❌ | ✅ | **✅ Tam Destek (`Studio` Paneli)** |
| PDF'ten Tek Tıkla Tam Teşekküllü Bilgi Kartı ve Sınav Setine Geçiş | ❌ | Kısıtlı | Yüzeysel | **✅ Doğrudan Entegre Köprü** |
| SM-2 Aralıklı Tekrar (`Tekrar Et / Zor / İyi / Kolay`) | ❌ | ✅ | ❌ | **✅ Tam Destek** |
| Adaptif Öğren (`Learn`) ve Sesli Telaffuz (`TTS 🔊`) | ❌ | ✅ | ❌ | **✅ Tam Destek** |
| Oyunlaştırılmış Modlar (`Match`, `Blocks`, `Blast`) | ❌ | ✅ | ❌ | **✅ Tam Destek** |
| Özelleştirilebilir 4 Soru Tipli Sınav & `Testi Yazdır` (`Print test`) | ❌ | ✅ | ❌ | **✅ Tam Destek** |
| Kütüphane, Klasör, Sınıf ve Çalışma Grubu Organizasyonu | ❌ | ✅ | Kısıtlı | **✅ Tam Destek** |

---

## 7. Sonuç

**LORN**, yapay zekâyı öğrencinin yerine düşünen pasif bir kopya aracına dönüştürmek yerine; öğrencinin kendi ders kaynaklarını anlamasını hızlandıran ve bilimsel öğrenme teknikleriyle (aktif hatırlama, aralıklı tekrar, çoklu sınav ve oyunlaştırma) bilgiyi kalıcı hale getiren **bütünleşik bir bilişsel öğrenme stüdyosu** olarak konumlanmaktadır. Google NotebookLM'in derinlikli kaynak sentezleme gücü ile Quizlet'in kanıtlanmış aktif alıştırma ekosistemini tek bir koyu temalı, yüksek performanslı ve güvenli mimaride birleştiren LORN; öğrenciler, sınav adayları ve eğitmenler için uçtan uca modern bir eğitim teknolojisi çözümü sunmaktadır.

