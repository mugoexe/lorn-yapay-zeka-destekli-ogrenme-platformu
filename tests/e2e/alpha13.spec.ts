import { test, expect } from "@playwright/test";
test("Alfa 13 · satır vurgusu, mobil alıştırma ve tekrar kartı", async ({ page }) => {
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
  if (process.env.LORN_PREVIEW_DIR)
    await dialog.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Büyüt");
  await click("Sığdır");
  await click("Bu alıntıyla çalış · 3 soru");
  await click("Başla veya devam et");
  await expect(dialog.getByText("403 Forbidden", { exact: true })).toBeVisible();
  await click("Sorulara geç");
  await dialog.getByLabel("Çalışma yanıtı").fill("403");
  await click("Kontrol et");
  await expect(dialog.getByText("Doğru", { exact: true })).toBeVisible();
  await click("Sıradaki soru");
  await expect(dialog.getByText(/Çoklu seçim · 2/)).toBeVisible();
  await close();
  await page.reload();
  await line.locator("button").click();
  await click("Bu alıntıyla çalış · 3 soru");
  await click("Başla veya devam et");
  await click("Sorulara geç");
  await expect(dialog.getByText(/Çoklu seçim · 2/)).toBeVisible();
  if (process.env.LORN_PREVIEW_DIR)
    await dialog.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/mobile.png" });
  await dialog.getByRole("checkbox", { name: "Forbidden", exact: true }).check();
  await dialog.getByRole("checkbox", { name: /Kimlik bilinse/ }).check();
  await click("Kontrol et");
  await click("Sıradaki soru");
  await dialog.getByLabel("Çalışma yanıtı").fill("deneme");
  await click("Kontrol et");
  await click("Sonucu gör");
  await click("Tekrar kartı oluştur");
  await expect(dialog.getByText(/Tekrar kartına git/)).toBeVisible();
  await click("Zorlandıklarımdan başla");
  await expect(dialog.getByText(/Boşluk doldurma · 1/)).toBeVisible();
  expect(errors).toEqual([]);
});
