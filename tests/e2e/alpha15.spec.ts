import { test, expect } from "@playwright/test";
test("Alfa 15 · karma sınav, puansız açıklama ve yeniden bağlanma", async ({ page }) => {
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

  const studio = page.getByLabel("Studio dönüşüm paneli");
  await studio.getByRole("button", { name: "Test", exact: true }).click();
  await click("Karma sınava geç");
  await page.setViewportSize({ width: 390, height: 844 });
  const input = dialog.getByLabel("Karma sınav yanıtı");
  await input.fill("emin değilim");
  await click("Yanıtı kontrol et");
  await expect(dialog.getByText(/puanlanmadı/)).toBeVisible();
  await input.fill("deneme yanıtı");
  await click("Yanıtı kontrol et");
  await expect(dialog.getByText(/Yanıtın · deneme yanıtı/)).toBeVisible();
  await close();
  await page.reload();
  await page.getByRole("button", { name: /Studio & Notlar/ }).click();
  await studio
    .getByRole("button", { name: /Testi aç/ })
    .first()
    .click();
  await expect(dialog.getByText(/Yanıtın · deneme yanıtı/)).toBeVisible();
  await click("Sonraki soru");
  await expect(dialog.getByText(/Soru 2 \/ 10/)).toBeVisible();
  await dialog.getByRole("checkbox").first().check();
  await click("Yanıtı kontrol et");
  await click("Sonraki soru");
  await expect(dialog.getByText(/Boşluk doldurma/).first()).toBeVisible();
  if (process.env.LORN_PREVIEW_DIR)
    await dialog.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/karma.png" });
  expect(errors).toEqual([]);
});
