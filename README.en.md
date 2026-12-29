<div align="center">
  <img src="public/icons/lorn-icon.svg" width="72" alt="">
  <h1>LORN</h1>
  <p><strong>Ask your notes a question, check the source, then practise what you missed.</strong></p>
  <p><a href="README.md">Türkçe</a> · <a href="https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/tag/v3.4.1">Release notes</a> · <a href="#try-it">Try a lesson</a></p>
</div>

LORN is an open-source study app with a **Turkish interface**. Collect lecture PDFs and notes in a notebook, open the passage behind an answer and turn it into flashcards or a quiz. Spaced repetition brings difficult cards back for review.

<a href="#try-it">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/resimler/v341/defter-koyu.png">
    <img src="docs/resimler/v341/defter-acik.png" alt="The same biology notebook with sources, a cited answer and study tools">
  </picture>
</a>

## Download 3.4.1

| Windows | macOS | Linux |
| :---: | :---: | :---: |
| [x64 · EXE](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-windows-x64-setup.exe) | [Apple Silicon · PKG](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-macos-arm64.pkg) &nbsp; [Intel · PKG](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/LORN-3.4.1-macos-x64.pkg) | [Fedora · RPM](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/lorn-3.4.1-2.x86_64.rpm) &nbsp; [Ubuntu · DEB](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/lorn_3.4.1-2_amd64.deb) |

Choose Apple Silicon for an M-series Mac. The installers lack verified publisher signatures. Windows or macOS may block installation. [Checksums](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/releases/download/v3.4.1/SHA256SUMS) · [Illustrated installation guide in Turkish](V3.4.1-KURULUM.md)

<a id="try-it"></a>
## Try a lesson without an API key

1. Open LORN and complete the setup wizard. Select **Kayıt Ol** to register on your installation.
2. Go to **Kaynak Defterleri → + Yeni Not Defteri Oluştur**. Name the notebook, then click **Oluştur**.
3. Choose **+ Not oluştur**, enter **Fotosentez** as the title and paste the following text.

   ```text
   Bitkilerde fotosentez kloroplastlarda gerçekleşir. Klorofil ışık enerjisini soğurur. Bitki, ışık enerjisini kullanarak su ve karbondioksitten şeker üretir. Bu süreçte oksijen açığa çıkar.
   ```

4. Click **Kaynağı Ekle**. Ask **Bitkilerde fotosentez nerede gerçekleşir?** (Where does photosynthesis take place in plants?)
5. Click **1** next to the answer. The first sentence identifies chloroplasts. Choose **Bu alıntıyla çalış** to practise with the passage.

Desktop data stays in your user profile. You can use Ollama locally. If you select a cloud provider, your question and relevant excerpts may be sent to that service.

## Run from source

Use Git, Node.js 22 and npm. The development server uses a separate SQLite database.

```bash
git clone https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu.git
cd lorn-yapay-zeka-destekli-ogrenme-platformu
npm ci
node scripts/init-v3.mjs
npm run db:generate
npx prisma migrate deploy
npm run dev
```

Open [127.0.0.1:3300](http://127.0.0.1:3300). Run `npm test` to check the project. [Report an issue](https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu/issues/new) · [MIT license](LICENSE)
