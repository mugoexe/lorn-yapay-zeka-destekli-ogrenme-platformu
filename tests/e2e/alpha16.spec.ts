import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
test("Alfa 16 · yerel yanıt ve işlem ayrıntıları", async ({ page }) => {
  test.skip(!process.env.LORN_STATS_PDF);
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
  await page
    .getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri")
    .fill("İstatistik dersi");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click({ timeout: 10000 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 10000 });

  await click("+ Kaynak ekle");
  await page.locator("input[type=file]").setInputFiles({
    name: "İstatistik.pdf",
    mimeType: "application/pdf",
    buffer: await readFile(process.env.LORN_STATS_PDF!),
  });
  await expect(page.getByRole("checkbox", { name: /İstatistik.pdf/ })).toBeChecked({
    timeout: 30000,
  });
  const ask = async (q: string) => {
    await page.locator('form:has(button[aria-label="Soruyu gönder"]) input').fill(q);
    await click("Soruyu gönder");
  };
  await ask("Quiz 1'de en düşük ve en yüksek puan kaçtır, ranj kaçtır?");
  await expect(
    page.getByText(/en düşük puan 5, en yüksek puan 9 olup ranj 9-5= 4/).first(),
  ).toBeVisible();
  await page.getByText("Yerel yanıt", { exact: true }).first().click();
  await expect(page.getByText(/Dil modeli çağrısı · 0/).first()).toBeVisible();
  if (process.env.LORN_PREVIEW_DIR)
    await page.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/hibrit.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(/Dil modeli çağrısı · 0/).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  expect(errors).toEqual([]);
});
