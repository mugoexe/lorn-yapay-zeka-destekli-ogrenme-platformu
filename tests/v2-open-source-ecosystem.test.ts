import fs from "node:fs";
import path from "node:path";
import { vi, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { registerUser } from "@/features/auth/service";
import {
  exportUserKvkkData,
  getUserAccountSettings,
  updateUserAiProviderSettings,
} from "@/features/account/service";
import { updateAiSettingsSchema } from "@/features/account/schemas";
import { parseServerEnv } from "@/server/env";
import { listLocalOllamaModels, resolveUserAiConfig } from "@/server/ai/runtime-client";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import { addPastedSourceForUser } from "@/features/notebook-studio/service";
import {
  decryptUserSecret,
  encryptUserSecret,
  maskApiKeyHint,
  validateAiBaseUrl,
  validateExternalWebUrl,
} from "@/server/security/secret-vault";
import {
  extractReadableTextFromHtml,
  extractYouTubeVideoId,
  parseYouTubeCaptionXml,
} from "@/server/documents/web-youtube-ingest";
import {
  addWebOrYouTubeSourceForUser,
  createNotebookForUser,
  generateNotebookSummaryForUser,
  getNotebookWorkspaceData,
} from "@/features/notebook-studio/service";
import { addWebOrYouTubeSourceSchema } from "@/features/notebook-studio/schemas";
import {
  formatDeckAsAnkiTxt,
  formatDeckAsCsv,
  formatDeckAsPortableJson,
  formatDeckAsQuizletTsv,
} from "@/features/sets/deck-export";
import { parseBulkCards } from "@/features/sets/bulk-import";
import { createStudySetForUser } from "@/features/sets/service";
import { getStudyDashboardStats, recordCardSm2Review } from "@/features/study/service";
import manifest from "@/app/manifest";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

describe("LORN v2.0 — Açık Kaynak Ekosistem Yükseltmesi (BYOK/Ollama, YouTube/Web RAG, Anki, Isı Haritası, PWA & Masaüstü)", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("AES-256-GCM şifreli BYOK kasası anahtarları güvenle şifreler, çözer ve bozulmuş veriyi reddeder", () => {
    const rawKey = "AIzaSyTestSecretKeyForLornV2_987654";
    const encrypted = encryptUserSecret(rawKey);

    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain(rawKey);
    expect(decryptUserSecret(encrypted)).toBe(rawKey);
    expect(maskApiKeyHint(rawKey)).toBe("AIza••••7654");

    // Auth tag veya şifreli veri kurcalanırsa null dönmeli
    const tampered = `${encrypted.slice(0, -2)}ff`;
    expect(decryptUserSecret(tampered)).toBeNull();
  });

  it("SSRF güvenlik katmanı iç ağ/bulut metadata adreslerini engeller; Ollama için güvenli localhost izni verir", () => {
    expect(() => validateExternalWebUrl("http://127.0.0.1:8080/admin")).toThrow();
    expect(() => validateExternalWebUrl("http://localhost:3000/api")).toThrow();
    expect(() => validateExternalWebUrl("http://169.254.169.254/latest/meta-data/")).toThrow();
    expect(() => validateExternalWebUrl("http://192.168.1.15/router")).toThrow();
    expect(() => validateExternalWebUrl("http://metadata.google.internal/computeMetadata/v1/")).toThrow();
    expect(() => validateExternalWebUrl("file:///etc/passwd")).toThrow();
    expect(() => validateExternalWebUrl("https://user:pass@example.com/article")).toThrow();

    const validPublic = validateExternalWebUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(validPublic.hostname).toBe("www.youtube.com");

    // Ollama yerel loopback ve host.docker.internal adreslerini kabul etmeli, özel LAN IP'lerini reddetmeli
    expect(validateAiBaseUrl("http://127.0.0.1:11434/", "OLLAMA")).toBe("http://127.0.0.1:11434");
    expect(validateAiBaseUrl("http://host.docker.internal:11434", "OLLAMA")).toBe(
      "http://host.docker.internal:11434",
    );
    expect(() => validateAiBaseUrl("http://169.254.169.254:11434", "OLLAMA")).toThrow();

    // Uzaktaki OpenAI-uyumlu uç noktalar HTTPS zorunluluğuna tabi olmalı
    expect(() => validateAiBaseUrl("http://api.groq.com/openai/v1", "OPENAI_COMPAT")).toThrow();
    expect(validateAiBaseUrl("https://api.groq.com/openai/v1/", "OPENAI_COMPAT")).toBe(
      "https://api.groq.com/openai/v1",
    );
  });

  it("Kullanıcı çoklu AI sağlayıcı ayarları (GEMINI_BYOK, OLLAMA, OPENAI_COMPAT) kaydedilir ve KVKK dışa aktarımında gizli anahtar sızmaz", async () => {
    expect(
      updateAiSettingsSchema.safeParse({
        provider: "OLLAMA",
        extraInjectedField: true,
      }).success,
    ).toBe(false);

    const tag = `${Date.now()}-byok`;
    const user = await registerUser({
      name: "BYOK Test Öğrenci",
      email: `v2-byok-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    // Anahtarsız GEMINI_BYOK reddedilmeli
    await expect(
      updateUserAiProviderSettings({ provider: "GEMINI_BYOK" }, user),
    ).rejects.toThrow();

    const secretApiKey = "AIzaSyPersonalGeminiKey_1234567890";
    const savedByok = await updateUserAiProviderSettings(
      {
        provider: "GEMINI_BYOK",
        model: "gemini-2.5-flash",
        apiKey: secretApiKey,
      },
      user,
    );

    expect(savedByok.aiProviderPref).toBe("GEMINI_BYOK");
    expect(savedByok.aiKeyHint).toBe("AIza••••7890");

    const resolved = await resolveUserAiConfig(user.id);
    expect(resolved.provider).toBe("GEMINI_BYOK");
    expect(resolved.apiKey).toBe(secretApiKey);

    // Hesap ayarları sorgusu şifreli veya açık anahtarı döndürmemeli
    const settings = await getUserAccountSettings(user);
    expect(JSON.stringify(settings)).not.toContain(secretApiKey);
    expect("aiApiKeyEnc" in settings).toBe(false);

    // KVKK veri dışa aktarımı hiçbir koşulda API anahtarını veya şifreli kasayı sızdırmamalı
    const kvkkDump = JSON.stringify(await exportUserKvkkData(user));
    expect(kvkkDump).not.toContain(secretApiKey);
    expect(kvkkDump).not.toContain("aiApiKeyEnc");

    // Yerel Ollama moduna geçiş ve kayıtlı anahtarı temizleme
    const savedOllama = await updateUserAiProviderSettings(
      {
        provider: "OLLAMA",
        model: "llama3.2",
        baseUrl: "http://127.0.0.1:11434",
        clearSavedKey: true,
      },
      user,
    );
    expect(savedOllama.aiProviderPref).toBe("OLLAMA");
    expect(savedOllama.aiBaseUrl).toBe("http://127.0.0.1:11434");
    expect(savedOllama.aiKeyHint).toBeNull();
  });

  it("YouTube video ID/altyazı XML ayrıştırıcıları, HTML okuyucu ve Not Defteri YouTube RAG atıf akışı çalışır", async () => {
    expect(
      addWebOrYouTubeSourceSchema.safeParse({
        notebookId: "nb1",
        url: "https://youtu.be/dQw4w9WgXcQ",
        untrusted: 1,
      }).success,
    ).toBe(false);

    expect(extractYouTubeVideoId(new URL("https://www.youtube.com/watch?v=aircAruvnKk"))).toBe(
      "aircAruvnKk",
    );
    expect(extractYouTubeVideoId(new URL("https://youtu.be/aircAruvnKk?t=42"))).toBe(
      "aircAruvnKk",
    );
    expect(extractYouTubeVideoId(new URL("https://www.youtube.com/shorts/aircAruvnKk"))).toBe(
      "aircAruvnKk",
    );
    expect(extractYouTubeVideoId(new URL("https://example.org/ders-notu"))).toBeNull();

    const sampleXml = `
      <transcript>
        <text start="5.2" dur="3.1">Yapay sinir ağlarında &amp; geri yayılım algoritması</text>
        <text start="68.9" dur="4.0">&lt;script&gt;alert(1)&lt;/script&gt;Gradyan inişi ile ağırlıkları günceller.</text>
      </transcript>
    `;
    const parsedCaptions = parseYouTubeCaptionXml(sampleXml);
    expect(parsedCaptions).toContain("[00:05] Yapay sinir ağlarında & geri yayılım algoritması");
    expect(parsedCaptions).toContain("[01:08]");
    expect(parsedCaptions).toContain("Gradyan inişi ile ağırlıkları günceller.");
    expect(parsedCaptions).not.toContain("<script>");

    const sampleHtml = `
      <html>
        <head><title>Denetimli Öğrenme Ders Notu</title><script>window.evil=1;</script></head>
        <body>
          <nav>Üst Menü</nav>
          <article>
            <h1>Karar Ağaçları ve Entropi</h1>
            <p>Bilgi kazancı (Information Gain), düğüm bölünmelerinde belirsizliği azaltır.</p>
          </article>
          <footer>Telif Hakkı</footer>
        </body>
      </html>
    `;
    const readable = extractReadableTextFromHtml(sampleHtml);
    expect(readable.title).toBe("Denetimli Öğrenme Ders Notu");
    expect(readable.bodyText).toContain("Karar Ağaçları ve Entropi");
    expect(readable.bodyText).not.toContain("window.evil");
    expect(readable.bodyText).not.toContain("Üst Menü");

    // Çevrimdışı sandbox ortamında manualTranscript yedeklemesiyle YouTube kaynağı ekleme + RAG [1] özeti
    const tag = `${Date.now()}-yt`;
    const student = await registerUser({
      name: "YouTube Sentez Öğrencisi",
      email: `v2-yt-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const notebook = await createNotebookForUser(
      { title: "Derin Öğrenme Video Defteri" },
      student,
    );

    // Force the offline case explicitly so CI does not depend on YouTube latency.
    const offline = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Offline"));
    const ytSource = await addWebOrYouTubeSourceForUser(
      {
        notebookId: notebook.id,
        url: "https://www.youtube.com/watch?v=aircAruvnKk",
        customTitle: "3Blue1Brown — Sinir Ağları Ders 1",
        manualTranscript:
          "[00:00] Çok katmanlı algılayıcılar giriş katmanı, gizli katmanlar ve çıkış katmanından oluşur. " +
          "[02:15] Aktivasyon fonksiyonu olarak ReLU doğrusal olmayan ilişkileri öğrenmeyi sağlar.",
      },
      student,
    ).finally(() => offline.mockRestore());

    expect(ytSource.sourceType).toBe("YOUTUBE");

    const workspace = await getNotebookWorkspaceData(notebook.id, student);
    expect(workspace.sources[0]?.sourceUrl).toBe("https://www.youtube.com/watch?v=aircAruvnKk");

    const summary = await generateNotebookSummaryForUser(
      { notebookId: notebook.id },
      student,
    );
    expect(summary.message.content).toContain("[1]");
    expect(summary.message.citations.length).toBeGreaterThan(0);
  });

  it("Anki (.txt), CSV, Quizlet TSV ve LORN JSON dışa aktarım formatları parseBulkCards ile kayıpsız geri içe aktarılır", () => {
    const sampleCards = [
      {
        term: "Precision (Kesinlik)",
        definition: "TP / (TP + FP) oranıdır.",
        hint: "Yanlış alarm maliyeti",
      },
      {
        term: "Recall (Duyarlılık)",
        definition: "TP / (TP + FN) oranıdır.",
        hint: "",
      },
    ];

    const ankiTxt = formatDeckAsAnkiTxt("Model Başarı Metrikleri", sampleCards);
    expect(ankiTxt).toContain("#separator:tab");
    expect(ankiTxt).toContain("#deck:Model Başarı Metrikleri");
    expect(ankiTxt).toContain("#tags:LORN");

    // Anki dosyasını LORN toplu içe aktarıcıya geri besle (başlık direktifleri otomatik atlanmalı)
    const reimportedFromAnki = parseBulkCards({
      rawText: ankiTxt,
      delimiter: "auto",
    });
    expect(reimportedFromAnki.skippedLines).toEqual([]);
    expect(reimportedFromAnki.cards).toHaveLength(2);
    expect(reimportedFromAnki.cards[0]?.term).toBe("Precision (Kesinlik)");
    expect(reimportedFromAnki.cards[0]?.definition).toContain("TP / (TP + FP)");

    // CSV dışa aktarımı ve başlık satırını atlayarak geri içe aktarma
    const csvText = formatDeckAsCsv(sampleCards);
    const reimportedFromCsv = parseBulkCards({
      rawText: csvText,
      delimiter: "comma",
    });
    expect(reimportedFromCsv.cards).toHaveLength(2);
    expect(reimportedFromCsv.cards[1]?.term).toBe("Recall (Duyarlılık)");

    expect(formatDeckAsQuizletTsv(sampleCards)).toContain("Precision (Kesinlik)\tTP / (TP + FP) oranıdır.");

    const portable = JSON.parse(
      formatDeckAsPortableJson("Metrikler", "Vize seti", sampleCards),
    ) as { format: string; cardCount: number };
    expect(portable.format).toBe("lorn-deck-v2");
    expect(portable.cardCount).toBe(2);
  });

  it("12 haftalık (84 gün) çalışma ısı haritası ve SM-2 hafıza olgunluğu (Öğreniliyor / Genç / Kalıcı) doğru hesaplanır", async () => {
    const tag = `${Date.now()}-heatmap`;
    const student = await registerUser({
      name: "Isı Haritası Öğrencisi",
      email: `v2-heat-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const createdSet = await createStudySetForUser(
      {
        title: "SM-2 Olgunluk Test Seti",
        visibility: "PRIVATE",
        cards: [
          { term: "Kart 1", definition: "Öğreniliyor (<3 gün)", hint: "" },
          { term: "Kart 2", definition: "Genç (3-20 gün)", hint: "" },
          { term: "Kart 3", definition: "Kalıcı (21+ gün)", hint: "" },
        ],
      },
      student,
    );

    const cards = await db.flashcard.findMany({
      where: { setId: createdSet.id },
      orderBy: { position: "asc" },
    });

    const now = new Date();
    // Kart 1: gerçek SM-2 değerlendirmesi (rating: 1 -> Tekrar Et / ≤5 dk -> Öğreniliyor)
    await recordCardSm2Review({ cardId: cards[0]!.id, rating: 1 }, student, now);

    // Kart 2 (Genç: 7 gün) ve Kart 3 (Kalıcı: 30 gün) olgunluk seviyelerini doğrula
    await db.studyProgress.createMany({
      data: [
        {
          userId: student.id,
          cardId: cards[1]!.id,
          easeFactor: 2.5,
          intervalDays: 7,
          repetitions: 2,
          lastRating: 3,
          nextReviewAt: new Date(now.getTime() + 7 * 86_400_000),
        },
        {
          userId: student.id,
          cardId: cards[2]!.id,
          easeFactor: 2.7,
          intervalDays: 30,
          repetitions: 5,
          lastRating: 4,
          nextReviewAt: new Date(now.getTime() + 30 * 86_400_000),
        },
      ],
    });

    const stats = await getStudyDashboardStats(student, now);
    expect(stats.heatmapDays).toHaveLength(84);
    expect(stats.activeDaysLast12Weeks).toBeGreaterThanOrEqual(1);
    expect(stats.reviewedTotalCount).toBe(3);
    expect(stats.mastery).toEqual({
      learningCount: 1,
      youngCount: 1,
      matureCount: 1,
    });
    expect(stats.heatmapDays[83]?.count).toBeGreaterThanOrEqual(3);
  });

  it("Kurulabilir PWA Manifest, Service Worker oto-güncelleme, Tauri masaüstü kabuğu ve MIT açık kaynak dosyaları eksiksizdir", () => {
    const webManifest = manifest();
    expect(webManifest.short_name).toBe("LORN V3");
    expect(webManifest.display).toBe("standalone");
    expect(webManifest.background_color).toBe("#14161B");
    expect(webManifest.icons?.length).toBeGreaterThanOrEqual(2);

    const root = process.cwd();
    for (const relPath of [
      "public/sw.js",
      "public/icons/lorn-icon.svg",
      "src-tauri/src/main.rs",
      "src-tauri/tauri.conf.json",
      "LICENSE",
      "CONTRIBUTING.md",
      "src/components/layout/theme-switcher.tsx",
    ]) {
      expect(fs.existsSync(path.join(root, relPath)), `${relPath} mevcut olmalı`).toBe(true);
    }

    const swContent = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");
    expect(swContent).toContain("SKIP_WAITING");
  });

  it("v2.1 — Tam kitap Okapi BM25 + Türkçe kök eşleşmesi, çoklu kaynak dengesi ve 4 göz konforu teması çalışır", async () => {
    // AI_PROVIDER='ollama' ortam şeması doğrulaması
    const parsedEnv = parseServerEnv({
      NODE_ENV: "test",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      DATABASE_URL: "file:./dev.db",
      AUTH_SECRET: "lorn-test-secret-key-at-least-32-characters-long",
      AI_PROVIDER: "ollama",
      OLLAMA_BASE_URL: "http://127.0.0.1:11434",
      OLLAMA_MODEL: "qwen2.5:3b",
    });
    expect(parsedEnv.AI_PROVIDER).toBe("ollama");
    expect(parsedEnv.OLLAMA_MODEL).toBe("qwen2.5:3b");

    // SSRF koruması listLocalOllamaModels üzerinde de geçerli olmalı
    await expect(listLocalOllamaModels("http://169.254.169.254:11434")).rejects.toThrow();

    // Türkçe çekim eki almış sorgunun ("entropinin", "gradyanların") Okapi BM25 ile doğru kaynağı en üste taşıması
    const tag = `${Date.now()}-bm25`;
    const student = await registerUser({
      name: "BM25 Test Öğrenci",
      email: `v21-bm25-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const nb = await createNotebookForUser({ title: "Çoklu Kaynak BM25 Defteri" }, student);
    await addPastedSourceForUser(
      {
        notebookId: nb.id,
        title: "Kaynak-A-Optimizasyon.txt",
        content:
          "Gradyan inişi algoritması kayıp fonksiyonunun türevini hesaplayarak ağırlıkları günceller.",
        sourceType: "TEXT",
      },
      student,
    );
    await addPastedSourceForUser(
      {
        notebookId: nb.id,
        title: "Kaynak-B-Termodinamik.txt",
        content:
          "Entropi kapalı bir termodinamik sistemdeki düzensizlik ve enerji dağılım ölçüsüdür.",
        sourceType: "TEXT",
      },
      student,
    );

    // Özet modunda (sorgusuz) her iki seçili kaynaktan da dengeli parça gelmeli
    const balanced = await retrieveSelectedNotebookChunks({ notebookId: nb.id, topK: 4 });
    const distinctSources = new Set(balanced.map((c) => c.sourceTitle));
    expect(distinctSources.size).toBe(2);

    // Türkçe ek almış "gradyanların türevleriyle" sorgusu Kaynak-A'yı 1. sıraya getirmeli
    const ranked = await retrieveSelectedNotebookChunks({
      notebookId: nb.id,
      query: "gradyanların türevleriyle ağırlık güncellemesi",
      topK: 2,
    });
    expect(ranked[0]?.sourceTitle).toBe("Kaynak-A-Optimizasyon.txt");

    // 4 Göz konforu temasının tamamı globals.css içinde tanımlı olmalı
    const css = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
    for (const themeId of ["slate", "sepia", "light", "midnight"]) {
      expect(css).toContain(`data-theme="${themeId}"`);
    }
  });
});
