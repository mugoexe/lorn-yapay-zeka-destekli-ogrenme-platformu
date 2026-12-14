export const tr = {
  brand: {
    name: "LORN",
    tagline: "Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu",
    askAssistant: "Ask LORN",
  },
  topbar: {
    toggleSidebar: "Kenar çubuğunu aç/kapat",
    searchPlaceholder: "Soru, bilgi kartı veya PDF kaynağı ara...",
    quickCreate: "Yeni içerik oluştur",
    studioModeBadge: "RAG + SM-2 Aktif",
    profileLabel: "Öğrenci Profili",
  },
  sidebar: {
    mainSection: "Genel",
    home: "Ana Sayfa",
    studyGroups: "Çalışma Grupları",
    games: "Oyunlar",
    notifications: "Bildirimler",
    librarySection: "Kütüphanem",
    flashcards: "Bilgi Kartları",
    notebooks: "Kaynak Defterleri",
    activities: "Etkinlikler",
    classes: "Sınıflar",
    folders: "Klasörler",
    practiceTests: "Deneme Testleri",
    pinnedSection: "Sabitlenenler",
    newFolder: "Yeni Klasör",
  },
  library: {
    heading: "Kütüphanem",
    subtitle:
      "PDF ders notlarınızı kaynak atıflı özetlere, bilgi kartlarına ve aralıklı tekrar sınavlarına dönüştürün.",
    createSetBannerTitle: "Yeni bir bilgi kartı seti veya AI kaynak defteri oluştur",
    createSetCta: "Oluştur",
    uploadPdfCta: "PDF Kaynağı Yükle",
    filterAll: "Tümü",
    searchSetsPlaceholder: "Bilgi kartlarında veya defterlerde ara...",
    tabs: {
      flashcards: "Bilgi Kartları",
      notebooks: "Kaynak Defterleri (PDF)",
      activities: "Etkinlikler",
      classes: "Sınıflar",
      folders: "Klasörler",
      practiceTests: "Deneme Testleri",
    },
    sampleSetsTitle: "Son Çalışma Materyalleri",
    studioPreviewTitle: "3 Sütunlu AI Not Defteri & Studio Mimarisi",
    sm2PreviewTitle: "SM-2 Aralıklı Tekrar Derecelendirme Önizlemesi",
    sm2Ratings: {
      repeat: { label: "Tekrar Et", interval: "≤ 5 dk" },
      hard: { label: "Zor", interval: "2 hafta" },
      okay: { label: "İyi", interval: "2 ay" },
      easy: { label: "Kolay", interval: "4 ay" },
    },
    studioTools: [
      { id: "audio", title: "Sesli Özet", desc: "İki konuşmacılı ders anlatımı" },
      { id: "slides", title: "Slayt Sunusu", desc: "Tam ekran konu sunumu" },
      { id: "video", title: "Videolu Özet", desc: "Görsel eşlikli anlatım akışı" },
      { id: "mindmap", title: "Zihin Haritası", desc: "Hiyerarşik kavram ağı" },
      { id: "reports", title: "Raporlar", desc: "Yapılandırılmış çalışma rehberi" },
      { id: "flashcards", title: "Bilgi Kartları", desc: "Tek tıkla SM-2 kart setine geçiş" },
      { id: "test", title: "Test", desc: "4 soru tipli özelleştirilebilir sınav" },
      { id: "infographic", title: "İnfografik", desc: "Kritik formül ve metrik özeti" },
    ],
  },
  assistantModal: {
    title: "Ask LORN — Sokratik Öğrenme Asistanı",
    description:
      "Doğrudan kopya yanıt vermek yerine seçili PDF kaynaklarınıza dayanarak ipuçları ve yönlendirici sorularla öğrenmenizi destekler.",
    inputPlaceholder: "Anlamadığınız bir kavramı veya formülü sorun...",
    close: "Kapat",
    send: "Sor",
  },
  common: {
    loading: "Yükleniyor...",
    empty: "Henüz kayıtlı içerik bulunmuyor.",
    retry: "Tekrar Dene",
    close: "Kapat",
  },
} as const;

export type Dictionary = typeof tr;

