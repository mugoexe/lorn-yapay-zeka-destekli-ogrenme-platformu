import { expect, test } from "@playwright/test";

function createSampleLecturePdfBuffer(): Buffer {
  const streamText = [
    "BT /F1 12 Tf 50 750 Td",
    "(Precision Kesinlik TP bolu TP arti FP formuludur ve spam filtrelemede kritiktir.) Tj",
    "0 -20 Td",
    "(Recall Duyarlilik TP bolu TP arti FN formuludur ve tibbi teshiste onceliklidir.) Tj",
    "0 -20 Td",
    "(F1 Skoru Kesinlik ve Duyarliligin harmonik ortalamasidir.) Tj",
    "ET",
  ].join("\n");

  const pdf = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(streamText, "ascii")} >>\nstream\n${streamText}\nendstream\nendobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    "trailer << /Root 1 0 R >>",
    "%%EOF",
  ].join("\n");

  return Buffer.from(pdf, "ascii");
}

test.describe("Faz 9 — LORN Uçtan Uca Kullanıcı Akışları, Erişilebilirlik ve Duyarlılık", () => {
  test("9.4.1 — Kayıt -> Klasör & Set -> Klavyeyle Flashcards SM-2 -> Test & Print -> Match Oyunu", async ({
    page,
  }) => {
    const tag = Date.now();
    await page.goto("/register");

    await page.getByPlaceholder("Örn. Muharrem Ünal").fill("E2E Öğrenci");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`e2e-${tag}@lorn.edu.tr`);
    await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();

    await expect(page).toHaveURL(/\/library/);

    // Yeni sabitlenmiş klasör oluştur
    await page.getByRole("button", { name: "Yeni Klasör" }).first().click();
    await page.getByLabel("Klasör adı").fill(`YZP Klasör ${tag}`);
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByText(`YZP Klasör ${tag}`).first()).toBeVisible();

    // Yeni bilgi kartı seti oluştur
    await page.goto("/sets/new");
    await page
      .getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri")
      .fill(`E2E Metrik Seti ${tag}`);

    const termInputs = page.getByPlaceholder("Örn. Precision (Kesinlik)");
    const defInputs = page.getByPlaceholder("Örn. TP / (TP + FP)");
    await termInputs.nth(0).fill("Precision");
    await defInputs.nth(0).fill("TP / (TP + FP)");
    await termInputs.nth(1).fill("Recall");
    await defInputs.nth(1).fill("TP / (TP + FN)");

    await page.getByRole("button", { name: "Seti Oluştur" }).first().click();
    await expect(page).toHaveURL(/\/sets\/(?!new$)[^/]+$/);
    const setUrl = page.url();

    // Flashcards 3B & Klavye SM-2 çalışması
    await page.goto(`${setUrl}/study`);
    await expect(
      page.getByRole("button", {
        name: "Bilgi kartını çevirmek için tıklayın veya Space tuşuna basın",
      }),
    ).toBeVisible();

    // Ön yüz görünür, arka yüz gizli (opaklık = 0) olmalı
    const frontFace = page.locator('[data-card-face="front"]');
    const backFace = page.locator('[data-card-face="back"]');
    await expect(frontFace).toHaveCSS("opacity", "1");
    await expect(backFace).toHaveCSS("opacity", "0");
    await expect(frontFace).toHaveAttribute("aria-hidden", "false");
    await expect(backFace).toHaveAttribute("aria-hidden", "true");

    await page.keyboard.press("Space");
    // 3B çevirme tamamlandığında yalnızca arka yüz görünür, ön yüz gizli olmalı
    await expect(frontFace).toHaveCSS("opacity", "0");
    await expect(backFace).toHaveCSS("opacity", "1");
    await expect(frontFace).toHaveAttribute("aria-hidden", "true");
    await expect(backFace).toHaveAttribute("aria-hidden", "false");

    await page.keyboard.press("4"); // Kolay (Easy)
    await page.keyboard.press("Space");
    await page.keyboard.press("3"); // İyi (Okay)

    await expect(page.getByText("Çalışma Turu Tamamlandı!")).toBeVisible();

    // Test Modu & Print Mizanpajı Kontrolü
    await page.goto(`${setUrl}/test`);
    await page.getByRole("button", { name: "Testi Başlat" }).click();
    await expect(page.getByRole("button", { name: "Testi Yazdır" })).toBeVisible();

    // @media print emülasyonunda sol menünün gizlendiğini doğrula
    await page.emulateMedia({ media: "print" });
    await expect(page.getByLabel("Ana navigasyon")).toBeHidden();
    await page.emulateMedia({ media: "screen" });

    const dontKnowBtns = page.getByRole("button", { name: "Bilmiyorum" });
    const count = await dontKnowBtns.count();
    for (let i = 0; i < count; i += 1) {
      await dontKnowBtns.nth(i).click();
    }
    await page.getByRole("button", { name: "Testi Bitir ve Değerlendir" }).click();
    await expect(page.getByText("Sınav Sonuç Karnesi")).toBeVisible();

    // Match (Eşleştir) Oyunu
    await page.goto(`${setUrl}/match`);
    await page.getByRole("button", { name: "Precision", exact: true }).click();
    await page.getByRole("button", { name: "TP / (TP + FP)", exact: true }).click();
    await page.getByRole("button", { name: "Recall", exact: true }).click();
    await page.getByRole("button", { name: "TP / (TP + FN)", exact: true }).click();
    await expect(page.getByRole("button", { name: "Tekrar Oyna" })).toBeVisible();
  });

  test("9.4.2 — AI Not Defteri -> PDF Yükleme -> Atıflı [1] Özet -> Studio Zihin Haritası ve Onaylı Kartlar", async ({
    page,
  }) => {
    const tag = Date.now();
    await page.goto("/register");
    await page.getByPlaceholder("Örn. Muharrem Ünal").fill("E2E RAG Öğrenci");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`e2e-rag-${tag}@lorn.edu.tr`);
    await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();
    await expect(page).toHaveURL(/\/library/);

    // Not Defteri Oluştur
    await page.goto("/notebooks");
    await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
    await page
      .getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri")
      .fill(`E2E Sentez Defteri ${tag}`);
    await page.getByRole("button", { name: "Oluştur", exact: true }).click();
    await expect(page).toHaveURL(/\/notebooks\/[^/]+$/);

    // Gerçek %PDF-1.4 ders PDF'i yükle
    await page.getByRole("button", { name: "+ Kaynak ekle" }).click();
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "model-basari-metrikleri.pdf",
      mimeType: "application/pdf",
      buffer: createSampleLecturePdfBuffer(),
    });

    await expect(page.getByText("model-basari-metrikleri.pdf").first()).toBeVisible();

    // Seçili kaynaklardan atıflı [1] ders özeti çıkar
    await page.getByRole("button", { name: "Seçili Kaynaklardan Ders Özeti Çıkar" }).click();
    const citationBadge = page.getByRole("button", { name: /^1$/ }).first();
    await expect(citationBadge).toBeVisible();
    await citationBadge.click();
    const pdfLink = page.getByRole("link", { name: /PDF’de sayfayı aç/ });
    await expect(pdfLink).toHaveAttribute("href", /#page=1$/);
    const file = await page.request.get((await pdfLink.getAttribute("href"))!, {
      headers: { Range: "bytes=0-4" },
    });
    expect(file.status()).toBe(206);
    expect((await file.body()).toString()).toBe("%PDF-");
    await page.getByRole("button", { name: "İpucu ver", exact: true }).click();
    await expect(page.getByText(/Yerel öğretmen/)).toBeVisible();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(citationBadge).toBeFocused();
    // Studio'dan Zihin Haritası üret
    const studioPanel = page.getByLabel("Studio dönüşüm paneli");
    await studioPanel.getByRole("button", { name: "Zihin Haritası" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    // Studio'dan önizleme ile Bilgi Kartları üret ve onayla, ardından SM-2 çalışma ekranına geç
    await studioPanel.getByRole("button", { name: "Bilgi Kartları" }).click();
    await page.getByText("48 saat sonrası için farklı soru ekle").first().click();
    await page.getByPlaceholder("Yeni kontrol sorusu").first().fill("Örnek kontrol sorusu nedir?");
    await page.getByPlaceholder("Beklenen kısa yanıt").first().fill("Deneme");
    await page.getByRole("button", { name: "Seçilenleri onayla ve başla" }).click();
    await expect(page).toHaveURL(/\/sets\/[^/]+\/study$/);
  });

  test("9.5 — Erişilebilirlik (ARIA / Klavye Odak) ve 360px, 768px, 1440px Duyarlılık Denetimi", async ({
    page,
  }) => {
    const viewports = [
      { width: 360, height: 800, label: "mobil-360" },
      { width: 768, height: 1024, label: "tablet-768" },
      { width: 1440, height: 900, label: "masaustu-1440" },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/library");

      await expect(page.getByLabel("Kenar çubuğunu aç/kapat")).toBeVisible();

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(hasHorizontalOverflow, `${vp.label} görünümünde yatay taşma olmamalı`).toBe(false);
    }

    // Klavye Tab odak gezintisi doğrulaması
    await page.keyboard.press("Tab");
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? "BODY");
    expect(["A", "BUTTON", "INPUT"]).toContain(activeTag);
  });

  test("v2.0 — PWA Manifest & Service Worker, 12 Haftalık Isı Haritası, Anki Dışa Aktarım, YouTube Kaynağı ve BYOK/Ollama Ayarları", async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as { short_name?: string; display?: string };
    expect(manifestJson.short_name).toBe("LORN V3");
    expect(manifestJson.display).toBe("standalone");

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(await swRes.text()).toContain("SKIP_WAITING");

    const tag = Date.now();
    await page.goto("/register");
    await page.getByPlaceholder("Örn. Muharrem Ünal").fill("E2E v2 Öğrenci");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`e2e-v2-${tag}@lorn.edu.tr`);
    await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();
    await expect(page).toHaveURL(/\/library/);

    // 12 haftalık ısı haritası kütüphanede görünmeli
    await expect(page.getByText(/Son 12 Haftalık Çalışma Isı Haritası/i)).toBeVisible();

    // Ayarlar sayfasında Çoklu AI / Ollama / BYOK paneli görünmeli ve Ollama seçilip kaydedilebilmeli
    await page.goto("/settings");
    await expect(page.getByText("Yerel Ollama (100% Çevrimdışı)")).toBeVisible();
    await page.getByText("Yerel Ollama (100% Çevrimdışı)").click();
    await page.getByRole("button", { name: /AI Tercihini Uygula/i }).click();
    await expect(page.getByText("Yapay zekâ tercihiniz kaydedildi.")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: /Yerel Ollama/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Tekrar yerleşik motora dön (çevrimdışı test ortamı için)
    await page.getByText("LORN Yerleşik Motor").click();
    await page.getByRole("button", { name: /AI Tercihini Uygula/i }).click();

    // Set oluşturup Anki Dışa Aktar penceresini doğrula
    await page.goto("/sets/new");
    await page
      .getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri")
      .fill(`v2 Anki Seti ${tag}`);
    const termInputs = page.getByPlaceholder("Örn. Precision (Kesinlik)");
    const defInputs = page.getByPlaceholder("Örn. TP / (TP + FP)");
    await termInputs.nth(0).fill("Gradient Descent");
    await defInputs.nth(0).fill("Kayıp fonksiyonunu minimize eden optimizasyon algoritması");
    await termInputs.nth(1).fill("Epoch");
    await defInputs.nth(1).fill("Tüm eğitim veri setinin ağdan bir kez geçmesi");
    await page.getByRole("button", { name: "Seti Oluştur" }).first().click();
    await expect(page).toHaveURL(/\/sets\/(?!new$)[^/]+$/);

    await page.getByRole("button", { name: /Dışa Aktar \(Anki \/ CSV\)/i }).click();
    await expect(page.getByText("Anki Deste Paketi (.txt)")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByText("Anki Deste Paketi (.txt)").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("-anki.txt");
  });
});
