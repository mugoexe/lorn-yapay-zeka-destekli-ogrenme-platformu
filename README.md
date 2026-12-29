<div align="center">
  <img src="public/icons/lorn-icon.svg" width="72" alt="">
  <h1>LORN</h1>
  <p><strong>Ders notlarınıza soru sorun, kaynağı kontrol edin, zorlandığınız konuları tekrar edin.</strong></p>
  <p><a href="#indir">İndir</a> · <a href="docs/KULLANIM_REHBERI.md">Resimli kullanım rehberi</a> · <a href="docs/KULLANIM_REHBERI.md#ders">Örnek ders</a> · <a href="README.en.md">English</a></p>
</div>

LORN, PDF’lerinizi ve ders notlarınızı aynı defterde toplar. Yanıtın yanındaki numaraya tıklayarak ilgili bölümü okuyabilir, ardından o bölümden sorular hazırlayıp bilgi kartlarıyla çalışabilirsiniz. İlk dersi denemek için API anahtarı veya dil modeli gerekmez.

<a href="docs/KULLANIM_REHBERI.md#gorunum">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/resimler/v341/defter-koyu.png">
    <img src="docs/resimler/v341/defter-acik.png" alt="Hücre ve Enerji defterinde kaynaklar, atıflı yanıt ve Stüdyo">
  </picture>
</a>

<a id="indir"></a>
## LORN 3.4.1 indir

| Windows | macOS | Linux |
| :---: | :---: | :---: |
| [x64 · EXE](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-windows-x64-setup.exe) | [Apple Silicon · PKG](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-macos-arm64.pkg) &nbsp; [Intel · PKG](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-macos-x64.pkg) | [Fedora · RPM](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/lorn-3.4.1-2.x86_64.rpm) &nbsp; [Ubuntu · DEB](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/lorn_3.4.1-2_amd64.deb) |

Mac’inizde M serisi çip varsa **Apple Silicon** paketini seçin. Paketlerde doğrulanmış yayıncı imzası bulunmuyor. İşletim sisteminiz kurulumu engelleyebilir.

[Resimli kurulum](V3.4.1-KURULUM.md) · [Sürüm notları](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/tag/v3.4.1) · [SHA256SUMS](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/SHA256SUMS)

## İlk dersiniz

1. **[Yanıtı doğrulayın](docs/KULLANIM_REHBERI.md#ders)** — Örnek biyoloji notunu ekleyip “Bitkilerde fotosentez nerede gerçekleşir?” diye sorun. Yanıttaki **1** numarasını açıp cümleyi notunuzla karşılaştırın.
2. **[Kendinizi sınayın](docs/KULLANIM_REHBERI.md#kartlar)** — Üç örnek kartı içe aktarın. Tanımı görmeden önce hatırlamaya çalışın ve yanıtınızı değerlendirin.
3. **[Tekrar edin](docs/KULLANIM_REHBERI.md#tekrar)** — **Bugün** ekranında sıradaki kartlara ve sınavda kaçırdığınız sorulara dönün.

Kendi PDF’nizle çalışırken [Studio](docs/KULLANIM_REHBERI.md#studio) ile özet, test ve zihin haritası oluşturabilirsiniz. Masaüstünde veriler kullanıcı klasörünüzde saklanır. [Bulut modeli seçerseniz](docs/KULLANIM_REHBERI.md#yapay-zeka) sorunuz ve ilgili kaynak parçaları sağlayıcıya gönderilebilir.

<a id="gelistirme"></a>
<details>
<summary><strong>Geliştiriciler için yerel kurulum ve testler</strong></summary>

Web uygulaması Next.js ve TypeScript, yerel veritabanı SQLite ve Prisma, masaüstü pencereleri Tauri 2 kullanır. Git, Node.js 22 ve npm ile başlayın.

```bash
git clone https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu.git
cd lorn-yapay-zeka-destekli-ogrenme-platformu
npm ci
node scripts/init-v3.mjs
npm run db:generate
npx prisma migrate deploy
npm run dev
```

[127.0.0.1:3300](http://127.0.0.1:3300) adresini açın. İlk hesabınızı **Kayıt Ol** ile oluşturun. Geliştirme veritabanı masaüstü profilinden ayrıdır.

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

[Mimari](docs/ARCHITECTURE_OVERVIEW.md) · [Masaüstü paketleme](V3.4.1-KURULUM.md) · [Sunucu kurulumu](docs/CANLI_DAGITIM_REHBERI.md) · [Katkı rehberi](CONTRIBUTING.md)

</details>

## Proje ve araştırma

**Muharrem Ünal** · Bartın Üniversitesi, Bartın Meslek Yüksekokulu, Elektronik ve Otomasyon Bölümü<br>
**Danışman** · Öğr. Gör. Celal DEMİR

[Proje makalesi](PROJE_MAKALESI.md) · [Yol haritası](ROADMAP.md) · [Alfa 1–17 deneyleri](docs/alfa-raporlari/README.md) · [Kalite raporu](docs/TEST_VE_KALITE_RAPORU.md) · [MIT lisansı](LICENSE)

Bir sorunla karşılaştıysanız [bildirim açın](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/issues/new). İşletim sisteminizi, LORN sürümünü ve sorunu tekrar oluşturan adımları yazın. Özel belgeleri ve API anahtarlarını paylaşmayın.
