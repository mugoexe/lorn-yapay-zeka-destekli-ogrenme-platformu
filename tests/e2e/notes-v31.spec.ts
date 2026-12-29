import { expect, test } from "@playwright/test";

test.describe("LORN v3.4.0 — Blok Not Çalışma Alanı, Kaynak Defteri Köprüsü ve Duyarlılık", () => {
  test("v3.1.1 — Mühendislik Şablonu (MathML + Mermaid SVG + Toggle + Kanban) ve Gömülü Bilgi Kartı Seti", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const tag = Date.now();
    await page.goto("/register");
    await page.getByPlaceholder("Örn. Muharrem Ünal").fill("E2E v3.1 Öğrenci");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`notes-v31-${tag}@lorn.test`);
    await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();
    await expect(page).toHaveURL(/\/library/);

    // /notes ana ekranını aç ve Mühendislik & Sayısal Ders Notu şablonundan sayfa yarat
    await page.goto("/notes");
    await expect(
      page.getByRole("heading", { name: "Notlarım ve Çalışma Sayfalarım" }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Mühendislik & Sayısal Ders Notu/i }).click();
    await expect(page).toHaveURL(/\/notes\/[^/]+$/);

    // 1. Yerel LaTeX -> MathML (<math>) doğrulaması
    const mathEl = page.locator("math").first();
    await expect(mathEl).toBeVisible();
    await expect(mathEl).toContainText("X");

    // 2. Yerel Mermaid -> SVG (svg[aria-label="Akış diyagramı"]) doğrulaması
    const diagramSvg = page.locator('svg[aria-label="Akış diyagramı"]');
    await expect(diagramSvg).toBeVisible();
    await expect(diagramSvg).toContainText("Analog Sinyal");

    // 3. Toggle (Açılır Soru-Cevap) bloğu ekleme ve aç/kapa doğrulaması
    await page.getByRole("button", { name: "Toggle", exact: true }).click();
    const toggleQuestion = page.getByPlaceholder("Açılır soru veya kavram başlığı...").last();
    await expect(toggleQuestion).toBeVisible();
    await toggleQuestion.fill("Örnekleme hızı yetersiz olursa ne oluşur?");

    const toggleBody = page.getByPlaceholder(/Gizlenebilir açıklama \/ cevap/).last();
    await toggleBody.fill("Aliasing (örtüşme) bozulması meydana gelir.");

    // Kendini Dene Modu ile cevapları gizle / geri aç
    await page.getByRole("button", { name: "Cevapları Gizle" }).click();
    await expect(toggleBody).toBeHidden();
    await page.getByRole("button", { name: "Cevapları Aç" }).click();
    await expect(toggleBody).toBeVisible();

    // 4. Kanban / Çalışma Veritabanı bloğu ekleme ve görünüm değiştirme
    await page.getByRole("button", { name: "Kanban", exact: true }).click();
    await expect(page.getByText("Yapılacak (1)")).toBeVisible();
    await page.getByRole("button", { name: "Kayıt", exact: true }).click();
    await expect(page.getByText("Yapılacak (2)")).toBeVisible();

    await page.getByRole("button", { name: "Tablo", exact: true }).click();
    await expect(page.getByRole("columnheader", { name: "Konu / Görev" })).toBeVisible();
    await page
      .locator('[id^="note-block-"]')
      .getByRole("button", { name: "Kanban", exact: true })
      .click();
    await expect(page.getByText("Yapılacak (2)")).toBeVisible();

    // Debounce kayıtlarının tamamlanmasını bekle
    await expect(page.getByText("Cihaza Kaydedildi")).toBeVisible();

    // 5. Not sayfasından gömülü Bilgi Kartı Seti Yarat ve kartı sayfa içinde çevir
    await page.getByRole("button", { name: /Kart Seti Yarat/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const createDeckBtn = dialog.getByRole("button", {
      name: /Seti Oluştur \(\d+ Kart\)/,
    });
    await expect(createDeckBtn).toBeVisible();
    await createDeckBtn.click();
    await expect(dialog).toBeHidden();

    // Sayfaya gömülen kart setini doğrula ve kartı ters çevir
    const frontCardBtn = page.getByRole("button", {
      name: /Terim \/ Soru \(Çevirmek için tıkla\)/,
    });
    await expect(frontCardBtn).toBeVisible();
    await expect(frontCardBtn).toContainText("Nyquist Teoremi");

    await frontCardBtn.click();
    const backCardBtn = page.getByRole("button", {
      name: /Tanım \/ Cevap \(Çevirmek için tıkla\)/,
    });
    await expect(backCardBtn).toBeVisible();
    await expect(backCardBtn).toContainText(/örnekleme hızının maksimum frekansın iki katını/i);

    expect(pageErrors).toEqual([]);
  });

  test("v3.1.2 — Kaynak Defteri Metin Özeti -> Not Sayfasına Aktar Köprüsü ve Yan Yana Not Tut (Split-View)", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const tag = Date.now();
    await page.goto("/register");
    await page.getByPlaceholder("Örn. Muharrem Ünal").fill("E2E Köprü Öğrenci");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`bridge-v31-${tag}@lorn.test`);
    await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
    await page.getByRole("button", { name: "Hesap Oluştur" }).click();
    await expect(page).toHaveURL(/\/library/);

    test.setTimeout(120000);
    // Yeni Kaynak Defteri oluştur
    await page.goto("/notebooks");
    const notebookTitle = `Sinyal Sentez Defteri ${tag}`;
    await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
    await page.getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri").fill(notebookTitle);
    await page.getByRole("button", { name: "Oluştur", exact: true }).click();
    await expect(page).toHaveURL(/\/notebooks\/[^/]+$/);
    const notebookUrl = page.url();

    // Yapıştırılmış metin kaynağı ekle
    await page.getByRole("button", { name: "+ Not oluştur" }).click();
    await page
      .getByPlaceholder("Kaynak Başlığı (Örn. 07. Kümeleme Ders Notu)")
      .fill("01. Nyquist ve Fourier Özeti");
    await page
      .getByPlaceholder("Ders içeriğini buraya yapıştırın (en az 20 karakter)...")
      .fill(
        [
          "Nyquist-Shannon örnekleme teoremine göre sürekli zamanlı bir sinyalin kayıpsız geri çatılabilmesi için örnekleme frekansı maksimum sinyal frekansının en az iki katı olmalıdır.",
          "Hızlı Fourier Dönüşümü (FFT), ayrık zamanlı sinyallerin frekans bileşenlerini O(N log N) zaman karmaşıklığıyla hesaplayan temel algoritmadır.",
          "Örnekleme frekansı kritik eşik değerinin altına düştüğünde yüksek frekanslı bileşenler düşük frekanslara katlanarak örtüşme (aliasing) hatası üretir.",
        ].join(" "),
      );
    await page.getByRole("button", { name: "Kaynağı Ekle" }).click();
    await expect(page.getByText("01. Nyquist ve Fourier Özeti").first()).toBeVisible();

    // Yan Yana Not Tut (Split-View) çekmecesini aç ve deftere bağlı sayfa başlat
    await page.getByRole("button", { name: "Yan Yana Not Tut" }).click();
    await expect(page.getByRole("button", { name: "Studio Paneline Dön" })).toBeVisible();
    await expect(page.getByLabel("Yan yana çalışılacak not sayfası")).toBeVisible();

    await page.getByRole("button", { name: /Bu Defter İçin Not Sayfası Aç/ }).click();
    await expect(page.getByRole("link", { name: /Tam Ekran Not Görünümünde Aç/ })).toBeVisible();

    // Split-View çekmecesini kapat
    await page.getByRole("button", { name: "Yan yana not panelini kapat" }).click();
    await expect(page.getByRole("button", { name: "Yan Yana Not Tut" })).toBeVisible();

    // Seçili kaynaktan özet üret ve "Not Sayfasına Aktar" ile /notes/[id]'ye köprüle
    await page.getByRole("button", { name: "Seçili Kaynaklardan Ders Özeti Çıkar" }).click();
    const sendToNotesBtn = page.getByRole("button", { name: "Not Sayfasına Aktar" }).first();
    await expect(sendToNotesBtn).toBeVisible({ timeout: 80000 });
    await sendToNotesBtn.click();

    const transferDialog = page.getByRole("dialog");
    await expect(transferDialog).toBeVisible();
    await transferDialog.getByRole("button", { name: "Aktar ve Sayfayı Aç" }).click();

    // Köprülenen not sayfasının açıldığını ve Kaynak Defteri bağlantısını doğrula
    await expect(page).toHaveURL(/\/notes\/[^/]+$/);
    const backToNotebookLink = page.getByRole("link", {
      name: new RegExp(`Kaynak Defteri: ${notebookTitle}`),
    });
    await expect(backToNotebookLink).toBeVisible();
    expect(await backToNotebookLink.getAttribute("href")).toBe(new URL(notebookUrl).pathname);

    expect(pageErrors).toEqual([]);
  });

  test("v3.1.3 — Admin Ayarları (Masaüstü Yöneticisi) ve Çekirdek Sayfalarda Mobil (390x844) & Masaüstü (1440x900) Sıfır Hata / Sıfır Taşma", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // İzole test veritabanındaki seed ADMIN hesabıyla giriş yap (Masaüstü Yönetim Kartını da doğrular)
    await page.goto("/login");
    await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill("admin@lorn.edu.tr");
    await page.getByPlaceholder("••••••••").fill("Lorn2026!");
    await page.locator("form").getByRole("button", { name: "Giriş Yap" }).click();
    await expect(page).toHaveURL(/\/library/);

    // /settings üzerinde Masaüstü Uygulaması, Yedekleme & Güncelleme Merkezi (v3.4.0) kartının sorunsuz yüklendiğini doğrula
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Profil Ayarları ve KVKK Veri Hakları" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /Masaüstü Uygulaması, Yedekleme & Güncelleme Merkezi/,
      }),
    ).toBeVisible();
    await expect(page.getByText("v3.4.0")).toBeVisible();

    const viewports = [
      { width: 390, height: 844, label: "mobil-390x844" },
      { width: 1440, height: 900, label: "masaustu-1440x900" },
    ] as const;

    const coreRoutes: Array<{ path: string; expectedHeading: RegExp }> = [
      { path: "/notebooks", expectedHeading: /AI Kaynak Defterleri/ },
      { path: "/today", expectedHeading: /Bugün|Günlük/i },
      { path: "/progress", expectedHeading: /Gelişimim/i },
      { path: "/library", expectedHeading: /Kütüphanem/i },
      { path: "/notes", expectedHeading: /Notlarım ve Çalışma Sayfalarım/i },
      { path: "/settings", expectedHeading: /Profil Ayarları ve KVKK Veri Hakları/i },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of coreRoutes) {
        await page.goto(route.path);
        await expect(
          page.getByRole("heading", { name: route.expectedHeading }).first(),
        ).toBeVisible();

        const overflowPx = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflowPx,
          `${route.path} (${vp.label}) sayfasında yatay taşma olmamalı (taşma: ${overflowPx}px)`,
        ).toBeLessThanOrEqual(1);
      }
    }

    expect(pageErrors).toEqual([]);
  });
});
