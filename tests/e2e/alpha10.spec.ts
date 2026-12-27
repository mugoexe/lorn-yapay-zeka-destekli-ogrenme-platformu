import { test, expect } from "@playwright/test";
test("Alfa 10 · kaynak sayfası, soru hedefi, zorluk, açıklama ve sonuç", async ({ page }) => {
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
  await expect(page.getByText("1 kaynak", { exact: true })).toBeVisible();
  const studio = page.getByLabel("Studio dönüşüm paneli");
  await studio.getByRole("button", { name: "Raporlar", exact: true }).click();
  await dialog.getByText(/Kaynak kapsamı · 1\/1/).click();
  await dialog
    .locator("summary")
    .filter({ hasText: /Idempotency/ })
    .click();
  await expect(dialog.getByRole("link", { name: /PDF’de sayfayı/ })).toHaveAttribute(
    "href",
    /#page=35$/,
  );
  await close();
  await studio.getByLabel("Zorluk").selectOption("hard");
  await studio.getByLabel("Soru hedefi").selectOption("5");
  await studio.getByRole("button", { name: "Test", exact: true }).click();
  await expect(dialog.getByText(/Soru 1 \/ 5 .*Zor/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 5; i++) {
    await expect(dialog.getByRole("button", { name: /^[ABCD] · / })).toHaveCount(4);
    await dialog.getByRole("button", { name: /^A · / }).click();
    await expect(dialog.getByRole("link", { name: /PDF’de sayfayı/ })).toBeVisible();
    await dialog.getByText("Diğer seçeneklerin gerekçeleri").click();
    await dialog.getByRole("button", { name: i === 4 ? "Sonucu gör" : "Sonraki soru" }).click();
  }
  await expect(dialog.getByText(/Sonuç ·/)).toBeVisible();
  await dialog.getByText("Tümünü yeniden çöz").click();
  await expect(dialog.getByText(/Soru 1 \/ 5/)).toBeVisible();
  await close();
  await page.setViewportSize({ width: 1440, height: 900 });
  await studio.getByLabel("Zorluk").selectOption("easy");
  await studio.getByRole("button", { name: "Test", exact: true }).click();
  await expect(dialog.getByRole("button", { name: /^[ABCD] · / })).toHaveCount(2);
  expect(errors).toEqual([]);
});
