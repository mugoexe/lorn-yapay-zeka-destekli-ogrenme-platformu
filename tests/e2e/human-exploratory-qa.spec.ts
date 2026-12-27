import fs from "node:fs";
import { expect, test } from "@playwright/test";

interface QaFinding {
  category:
    "CONSOLE_ERROR" | "PAGE_ERROR" | "CSP_VIOLATION" | "HTTP_ERROR" | "UX_BUG" | "FUNCTIONAL_BUG";
  route: string;
  detail: string;
}

function makePdfBuffer(): Buffer {
  const streamText = [
    "BT /F1 12 Tf 50 750 Td",
    "(Denetimli ogrenme etiketli verilerle siniflandirma ve regresyon modelleri kurar.) Tj",
    "0 -20 Td",
    "(Precision Kesinlik TP bolu TP arti FP olarak hesaplanir.) Tj",
    "0 -20 Td",
    "(Recall Duyarlilik TP bolu TP arti FN olarak hesaplanir.) Tj",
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

test("İnsan Simülasyonlu Tam Sistem Keşif ve Hata Avı (Guest, Student, Instructor, Admin)", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const findings: QaFinding[] = [];

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.addInitScript(() => {
    window.addEventListener("securitypolicyviolation", (e) => {
      console.error(`[CSP_VIOLATION] ${e.violatedDirective} blocked ${e.blockedURI}`);
    });
  });

  page.on("pageerror", (err) => {
    findings.push({
      category: "PAGE_ERROR",
      route: page.url(),
      detail: `${err.name}: ${err.message}`,
    });
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (text.includes("[CSP_VIOLATION]")) {
        findings.push({ category: "CSP_VIOLATION", route: page.url(), detail: text });
      } else {
        findings.push({ category: "CONSOLE_ERROR", route: page.url(), detail: text });
      }
    }
  });

  page.on("response", (res) => {
    if (res.status() >= 500) {
      findings.push({
        category: "HTTP_ERROR",
        route: res.url(),
        detail: `HTTP ${res.status()} on ${res.request().method()} ${res.url()}`,
      });
    }
  });

  // 1. MİSAFİR KULLANICI GEZİNTİSİ
  await page.goto("/");
  await page.goto("/games");
  await page.goto("/notebooks");

  // Misafirken Ask LORN butonunu dene -> 401 konsol hatası vermeden giriş yönlendirmesi göstermeli
  await page.getByRole("button", { name: /Ask LORN/i }).click();
  await expect(page.getByText(/Sokratik yapay zekâ asistanını kullanmak/i)).toBeVisible();
  await page.keyboard.press("Escape");

  // 2. ÖĞRENCİ GİRİŞİ (Seed: ogrenci@lorn.edu.tr / Lorn2026!)
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci: ogrenci@lorn\.edu\.tr/i }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);

  // Kütüphane sekmelerini tek tek insan gibi tıkla ve içerik farkını kontrol et
  await page.getByRole("button", { name: "Bilgi Kartları" }).click();
  const flashcardsHtml = await page.locator("main").innerText();
  await page.getByRole("button", { name: "Etkinlikler" }).click();
  const activitiesHtml = await page.locator("main").innerText();
  if (flashcardsHtml === activitiesHtml) {
    findings.push({
      category: "UX_BUG",
      route: "/library?tab=activities",
      detail:
        "'Etkinlikler' sekmesi 'Bilgi Kartları' sekmesiyle birebir aynı listeyi gösteriyor; gerçek çalışma etkinlikleri (sınav/oyun/tekrar geçmişi) listelenmiyor.",
    });
  }

  // Üst arama çubuğundan /library üzerinde arama gönderildiğinde kütüphane arama kutusu senkronize oluyor mu?
  const topSearch = page.getByPlaceholder("Soru, bilgi kartı veya PDF kaynağı ara...");
  await topSearch.fill("Precision");
  await topSearch.press("Enter");
  await expect(page).toHaveURL(/\/library\?q=Precision/);
  const libSearchVal = await page
    .getByPlaceholder("Bilgi kartlarında veya klasörlerde ara...")
    .inputValue();
  if (libSearchVal !== "Precision") {
    findings.push({
      category: "UX_BUG",
      route: "/library?q=Precision",
      detail: `Üst arama kutusundan Enter ile arama yapıldığında kütüphane iç arama kutusu güncellenmiyor (beklenen: 'Precision', gerçek: '${libSearchVal}').`,
    });
  }

  // Sol menüden Klasörler sekmesine tıklandığında sol menü aktif vurgusu doğru mu?
  await page
    .locator('aside[aria-label="Ana navigasyon"]')
    .getByRole("link", { name: "Klasörler" })
    .click();
  await page.waitForTimeout(250);
  const flashcardsNavClasses = await page
    .locator('aside[aria-label="Ana navigasyon"]')
    .getByRole("link", { name: "Bilgi Kartları" })
    .getAttribute("class");
  const foldersNavClasses = await page
    .locator('aside[aria-label="Ana navigasyon"]')
    .getByRole("link", { name: "Klasörler" })
    .getAttribute("class");
  if (
    flashcardsNavClasses?.includes("text-accent") &&
    !foldersNavClasses?.includes("text-accent")
  ) {
    findings.push({
      category: "UX_BUG",
      route: "/library?tab=folders",
      detail:
        "Sol menüden 'Klasörler' tıklandığında aktif vurgu 'Klasörler' yerine hâlâ 'Bilgi Kartları' üzerinde kalıyor.",
    });
  }

  // 3. YENİ SET (EŞ ANLAMLI AYNI TANIMLI KARTLAR DAHİL — CSV TOPLU İÇE AKTARMA)
  await page.goto("/sets/new");
  await page
    .getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri")
    .fill("QA İnsan Test Seti");
  await page.getByRole("button", { name: "CSV / Metinden Toplu İçe Aktar" }).click();
  await page
    .locator("textarea")
    .fill("big, büyük, İpucu: Sıfat\nlarge, büyük\nsea, deniz\nshell, deniz kabuğu");
  await page.getByRole("button", { name: "Kartları Sete Ekle" }).click();
  await page.getByRole("button", { name: "Seti Oluştur" }).first().click();
  await expect(page).toHaveURL(/\/sets\/(?!new$)[^/]+$/);
  const setUrl = page.url();

  // Learn (Öğren) Modunu Dene (SSR Hidrasyon #418 hatası olmamalı)
  await page.goto(`${setUrl}/learn`);
  await expect(page.getByText("Aşama 1: Kavram Tanıma")).toBeVisible();
  await page.getByRole("button", { name: "Bilmiyorum" }).click();
  await page.getByRole("button", { name: "Devam Et" }).click();

  // Test Modunu Dene (SSR Hidrasyon #418 hatası olmamalı + Cevap Anahtarı kontrolü)
  await page.goto(`${setUrl}/test`);
  await page.getByRole("button", { name: "Testi Başlat" }).click();
  await expect(page.getByRole("button", { name: "Testi Yazdır" })).toBeVisible();

  // Blast Oyununu Dene (Eş anlamlı "büyük" tanımı varken duplicate key konsol hatası veriyor mu?)
  await page.goto(`${setUrl}/blast`);
  await expect(page.getByText("Hedef Terim")).toBeVisible();
  await page.keyboard.press("1");
  await page.keyboard.press("2");
  await page.waitForTimeout(300);

  // Blocks Oyununu Dene
  await page.goto(`${setUrl}/blocks`);
  await expect(page.getByText("6x6 Bulmaca Izgarası")).toBeVisible();

  // 4. NOTEBOOK & 8 STUDIO ARACININ TAMAMINI İNSAN GİBİ AÇIP İÇERİĞİNİ KONTROL ET!
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
  await page
    .getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri")
    .fill("QA Studio Tam Tarama Defteri");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click();
  await expect(page).toHaveURL(/\/notebooks\/[^/]+$/);
  const nbUrl = page.url();

  await page.getByRole("button", { name: "+ Kaynak ekle" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "qa-ders.pdf",
    mimeType: "application/pdf",
    buffer: makePdfBuffer(),
  });
  await expect(page.getByText("qa-ders.pdf").first()).toBeVisible();

  // Ask LORN Sokratik Asistanı Not Defteri Bağlamında Dene
  await page.getByRole("button", { name: /Ask LORN/i }).click();
  await page
    .getByPlaceholder("Anlamadığınız bir kavramı veya formülü sorun...")
    .fill("Precision formülünü nasıl hatırlayabilirim?");
  await page.getByRole("button", { name: "Sor", exact: true }).click();
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");

  // 6 Modal Studio Aracını Tek Tek Aç ve Gerçek Görüntüleyicinin Render Olduğunu Doğrula!
  const modalStudioChecks: Array<{ tile: string; expectedTextOrSelector: string }> = [
    { tile: "Sesli Özet", expectedTextOrSelector: "Sesli Özeti Dinle" },
    { tile: "Slayt Sunusu", expectedTextOrSelector: "Slayt 1" },
    { tile: "Videolu Özet", expectedTextOrSelector: "Sahne 1 /" },
    { tile: "Zihin Haritası", expectedTextOrSelector: "svg" },
    { tile: "Raporlar", expectedTextOrSelector: ".md İndir" },
    { tile: "İnfografik", expectedTextOrSelector: "h4" },
  ];

  const studioPanel = page.getByLabel("Studio dönüşüm paneli");
  for (const check of modalStudioChecks) {
    await studioPanel.getByRole("button", { name: check.tile }).click();
    const dlg = page.getByRole("dialog");
    await expect(dlg).toBeVisible();
    await page.waitForTimeout(700);
    const hasExpected =
      check.expectedTextOrSelector === "svg" || check.expectedTextOrSelector === "h4"
        ? (await dlg.locator(check.expectedTextOrSelector).count()) > 0
        : await dlg
            .getByText(check.expectedTextOrSelector)
            .first()
            .isVisible()
            .catch(() => false);
    if (!hasExpected) {
      findings.push({
        category: "FUNCTIONAL_BUG",
        route: `${nbUrl} [Studio: ${check.tile}]`,
        detail: `Studio '${check.tile}' modalı açıldı ancak beklenen görüntüleyici ('${check.expectedTextOrSelector}') yüklenmedi (tembel yükleme/default export hatası olabilir).`,
      });
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  }

  // 5. PROFİL İSİM GÜNCELLEMESİNİN ÜST BARDA ANINDA YANSIMASI TESTİ (/settings)
  await page.goto("/settings");
  const nameInput = page.getByLabel("Ad Soyad");
  const originalName = await nameInput.inputValue();
  await nameInput.fill("Zeynep Yılmaz Test");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await page.waitForTimeout(500);
  await page.goto("/library");
  const avatarTitle = await page.locator("header div[title]").first().getAttribute("title");
  if (!avatarTitle?.includes("Zeynep Yılmaz Test")) {
    findings.push({
      category: "FUNCTIONAL_BUG",
      route: "/settings -> /library",
      detail: `Profil adı 'Zeynep Yılmaz Test' olarak kaydedildiği halde üst bar oturum bilgisinde eski JWT adı görünmeye devam ediyor ('${avatarTitle}').`,
    });
  }
  // İsmi geri yükle
  await page.goto("/settings");
  await page.getByLabel("Ad Soyad").fill(originalName);
  await page.getByRole("button", { name: "Kaydet" }).click();

  // 6. EĞİTMEN SINIFA MATERYAL ATADIĞINDA ÖĞRENCİ KÜTÜPHANESİNDE GÖRÜNÜYOR MU?
  const instContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const instPage = await instContext.newPage();
  await instPage.goto("/login");
  await instPage.getByRole("button", { name: /Eğitmen: celal\.demir@lorn\.edu\.tr/i }).click();
  await instPage.locator('form button[type="submit"]').click();
  await expect(instPage).toHaveURL(/\/library/);

  await instPage.goto("/classes");
  await instPage.getByRole("button", { name: "+ Yeni Sınıf Oluştur" }).click();
  const uniqueClassName = `QA Sınıfı ${Date.now()}`;
  await instPage.getByLabel("Ad").fill(uniqueClassName);
  await instPage.getByRole("button", { name: "Kaydet" }).click();
  await expect(instPage).toHaveURL(/\/classes\/[^/]+$/);
  const codeBtnText = await instPage.getByRole("button", { name: /Kod:/i }).innerText();
  const inviteCode = codeBtnText.replace(/.*Kod:\s*/i, "").trim();

  // Eğitmen özel bir set oluşturup sınıfa atar
  await instPage.goto("/sets/new");
  const sharedSetTitle = `Sınıf Özel Ders Seti ${Date.now()}`;
  await instPage
    .getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri")
    .fill(sharedSetTitle);
  await instPage.getByPlaceholder("Örn. Precision (Kesinlik)").first().fill("Otomasyon");
  await instPage.getByPlaceholder("Örn. TP / (TP + FP)").first().fill("PLC Kontrol");
  await instPage.getByRole("button", { name: "Seti Oluştur" }).first().click();
  await expect(instPage).toHaveURL(/\/sets\/(?!new$)[^/]+$/);

  await instPage.goto("/classes");
  await instPage.getByRole("link", { name: uniqueClassName }).click();
  await instPage.getByRole("button", { name: "+ Materyal Ata" }).click();
  await instPage.getByLabel("Materyal seç").selectOption({ label: sharedSetTitle });
  await instPage.getByRole("button", { name: "Sınıfa Ata" }).click();
  // Atama sunucu eyleminin tamamlanmasını bekle (sabit gecikme yerine görünür sonuç)
  await expect(instPage.getByText(sharedSetTitle).first()).toBeVisible();
  await instPage.waitForLoadState("networkidle");

  // Öğrenci davet koduyla katılır ve /library ekranında bu seti arar
  await page.goto("/classes");
  await page.getByLabel("Davet kodu").fill(inviteCode);
  await page.getByRole("button", { name: "Katıl" }).click();
  await expect(page).toHaveURL(/\/classes\/[^/]+$/);
  await expect(page.getByRole("button", { name: "Ayrıl", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Kod:|Materyal Ata|^Sil$/ })).toHaveCount(0);

  await page.goto("/library");
  const studentSeesClassSetInLibrary = await page
    .getByText(sharedSetTitle)
    .first()
    .waitFor({ state: "visible", timeout: 8_000 })
    .then(() => true)
    .catch(() => false);
  if (!studentSeesClassSetInLibrary) {
    findings.push({
      category: "FUNCTIONAL_BUG",
      route: "/library",
      detail:
        "Öğrencinin üye olduğu sınıfa atanan CLASS_ONLY bilgi kartı seti öğrencinin ana '/library' listesinde görünmüyor.",
    });
  }

  // 7. ADMIN PANELİ 4 SEKME DOĞRULAMASI (admin@lorn.edu.tr / Lorn2026!)
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const adminPage = await adminContext.newPage();
  adminPage.on("pageerror", (err) => {
    findings.push({
      category: "PAGE_ERROR",
      route: adminPage.url(),
      detail: `${err.name}: ${err.message}`,
    });
  });
  await adminPage.goto("/login");
  await adminPage.getByPlaceholder("ogrenci@lorn.edu.tr").fill("admin@lorn.edu.tr");
  await adminPage.getByPlaceholder("••••••••").fill("Lorn2026!");
  await adminPage.locator('form button[type="submit"]').click();
  await expect(adminPage).toHaveURL(/\/library/);
  await adminPage.goto("/admin");
  await expect(adminPage.getByText("Sistem Yönetim ve Denetim Paneli")).toBeVisible();
  await adminPage.getByRole("button", { name: "Açık İçerik Moderasyonu" }).click();
  await adminPage.getByRole("button", { name: "AI Kullanım Günlüğü" }).click();
  await adminPage.getByRole("button", { name: "Güvenlik Denetimi (Audit)" }).click();

  await adminContext.close();
  await instContext.close();
  await context.close();

  fs.writeFileSync("/tmp/lorn-qa-findings.json", JSON.stringify(findings, null, 2), "utf8");
  console.log("=== QA FINDINGS COUNT ===", findings.length);
  for (const f of findings) {
    console.log(`[${f.category}] (${f.route}) -> ${f.detail}`);
  }
  expect(findings).toEqual([]);
});
