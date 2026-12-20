# LORN Açık Kaynak Katkı ve Masaüstü/PWA Dağıtım Rehberi (`CONTRIBUTING.md`)

**LORN**, Quizlet tarzı aktif hatırlama (SM-2 aralıklı tekrar, sınav, oyunlaştırma) ile Google NotebookLM tarzı 3 sütunlu kaynak atıflı PDF/YouTube/Web sentez stüdyosunu birleştiren açık kaynaklı bir eğitim teknolojisi platformudur.

## 1. Hızlı Geliştirme Kurulumu

```bash
git clone https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu.git
cd lorn-yapay-zeka-destekli-ogrenme-platformu
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

## 2. Kendi Yapay Zekâ Motorunuzu Bağlama (BYOK & Yerel Ollama)

Uygulama içindeki **Ayarlar ve KVKK (`/settings`)** ekranından sunucu dosyalarına dokunmadan kendi sağlayıcınızı seçebilirsiniz:
- **Yerel Ollama (100% Çevrimdışı):** `ollama pull llama3.2` çalıştırdıktan sonra sağlayıcı olarak **Yerel Ollama** (`http://127.0.0.1:11434`) seçin.
- **Google Gemini BYOK:** Google AI Studio'dan aldığınız kendi API anahtarınızı girin (AES-256-GCM ile şifrelenerek saklanır).
- **OpenAI / Groq / OpenRouter / LM Studio:** Herhangi bir OpenAI `/v1` uyumlu adresi bağlayın.

## 3. Cihaza Uygulama Olarak Yükleme (PWA & Masaüstü Electron)

- **PWA (Web, Mobil & Masaüstü):** Tarayıcıda sol kenar çubuğunun altındaki **"Uygulamayı Cihaza Yükle"** düğmesine tıklayın. Yeni bir sürüm yayınlandığında sağ altta otomatik **"Yeni LORN Güncellemesi Hazır"** bildirimi belirir.
- **Masaüstü Uygulaması (Electron):**
  ```bash
  npm run build
  npm run desktop:start
  ```
  Kullanıcı verileri işletim sisteminin `userData` dizininde (`lorn.db`) izole tutulduğundan uygulama güncellemelerinde kartlarınız ve PDF kaynaklarınız korunur.

## 4. Kalite Kapıları (PR Göndermeden Önce Zorunlu)

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

