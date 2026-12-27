import { test, expect } from "@playwright/test";
test("Alfa 14 · netleştirme, yeni durum ve Studio tekrarı", async ({ page }) => {
  test.skip(!process.env.LORN_COURSE_PDF);
  test.setTimeout(120000);
  page.setDefaultTimeout(15000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
  await page.getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri").fill("API dersi");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click({ timeout: 10000 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
  const dialog = page.getByRole("dialog");
  const close = async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  };

  await click("+ Kaynak ekle");
  await page.locator("input[type=file]").setInputFiles(process.env.LORN_COURSE_PDF!);
  await expect(page.getByRole("checkbox", { name: /03_Hafta_Yapay/ })).toBeChecked({
    timeout: 30000,
  });
  await page
    .locator('form:has(button[aria-label="Soruyu gönder"]) input')
    .fill("HTTP 401 ile 403 durum kodlarının farkı nedir?");
  await click("Soruyu gönder");
  const line = page.locator("p").filter({ hasText: "403 Forbidden →" });
  await line.locator("button").click();
  await expect(dialog.getByText("Alıntının eşleşen bölümü")).toBeVisible();
  await expect(dialog.getByAltText("Kaynağın özgün PDF sayfası")).toBeVisible();
  const url = await dialog.getByText(/PDF’de sayfayı/).getAttribute("href");
  expect(url).toContain("&p=26");
  const bad = await page.request.get(
    url!.split("#")[0]!.replace(/v=[^&]+/, "v=old") + "&preview=1",
  );
  expect(bad.status()).toBe(404);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Bu alıntıyla çalış · 3 soru");
  await click("Başla veya devam et");
  await click("Sorulara geç");
  await dialog.getByLabel("Çalışma yanıtı").fill("40");
  await click("Kontrol et");
  await expect(dialog.getByText(/puanlanmadı/)).toBeVisible();
  await dialog.getByLabel("Çalışma yanıtı").fill("401");
  await click("Kontrol et");
  await expect(dialog.getByText("Tekrar konusu · Konu")).toBeVisible();
  await expect(dialog.getByText(/Oturumu açık bir öğrenci/)).toBeVisible();
  await dialog.getByLabel("Yeni durum yanıtı").fill("403");
  await click("Yeni yanıtı kontrol et");
  await expect(dialog.getByText(/Yeni durumu doğru/)).toBeVisible();
  await expect(page.getByText(/ayrıştırıldı ve kaynaklara eklendi/)).toHaveCount(0);
  if (process.env.LORN_PREVIEW_DIR)
    await dialog.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/yeniden.png" });
  await close();
  await page.reload();
  await line.locator("button").click();
  await click("Bu alıntıyla çalış · 3 soru");
  await click("Başla veya devam et");
  await expect(dialog.getByText(/Yeni durumu doğru/)).toBeVisible();
  await close();
  await page.setViewportSize({ width: 1280, height: 900 });
  const studio = page.getByLabel("Studio dönüşüm paneli");
  await studio.getByRole("button", { name: "Test", exact: true }).click();
  for (let i = 1; i <= 10; i++) {
    await dialog.getByRole("button", { name: /^A · / }).click();
    await expect(dialog.getByText("Diğer seçeneklerin gerekçeleri")).toBeVisible();
    if (await dialog.getByText("Bu yanlışla çalış").count()) {
      await click("Bu yanlışla çalış");
      await click("Başla veya devam et");
      await expect(dialog.getByText("Sorulara geç")).toBeVisible();
      await click("← Alıntıya dön");
      await expect(dialog.getByText(/Tekrar konusu/)).toBeVisible();
      expect(errors).toEqual([]);
      return;
    }
    if (i < 10) await click("Sonraki soru");
  }
  throw new Error("Yanlış seçim senaryosuna ulaşılamadı.");
});
