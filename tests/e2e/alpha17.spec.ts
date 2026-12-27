import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
test("Alfa 17 · konu ayrımı, tablo ve iptal", async ({ page }) => {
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

  await click("+ Kaynak ekle");
  await page.locator("input[type=file]").setInputFiles({
    name: "API.pdf",
    mimeType: "application/pdf",
    buffer: await readFile(process.env.LORN_COURSE_PDF!),
  });
  await expect(page.getByRole("checkbox", { name: /API.pdf/ })).toBeChecked({
    timeout: 30000,
  });
  const ask = async (q: string) => {
    await page.locator('form:has(button[aria-label="Soruyu gönder"]) input').fill(q);
    await click("Soruyu gönder");
  };
  await ask(
    "401 ve 403 için iki satırlık tablo kur. Bir sütun olası neden, bir sütun neyi kontrol edeceğim olsun.",
  );
  const table = page.locator("main table").filter({ hasText: "İlk adım" }).first();
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.getByRole("button").first()).toBeVisible();
  await page.getByText("Yerel yanıt", { exact: true }).first().click();
  await expect(page.getByText(/Arama \d+ ms/).first()).toBeVisible();
  if (process.env.LORN_PREVIEW_DIR)
    await page.screenshot({ path: process.env.LORN_PREVIEW_DIR + "/alpha17.png" });
  const one = "Yalnızca Authentication ve Authorization konularını kısaca özetle.";
  await ask(one);
  await expect(page.getByText("Authentication", { exact: true }).first()).toBeVisible();
  await ask("Yalnızca Retry ve Exponential Backoff konularını kısaca özetle.");
  await expect(page.getByText("Exponential Backoff", { exact: true }).first()).toBeVisible();
  await ask(one);
  await expect(page.getByText("Kayıtlı yanıt", { exact: true }).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.route("**/api/notebooks/ask", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.abort().catch(() => {});
  });
  await ask("Bu dersin genel özetini çıkar");
  await click("Durdur");
  await expect(page.locator('form:has(button[aria-label="Soruyu gönder"]) input')).toHaveValue(
    "Bu dersin genel özetini çıkar",
  );
  expect(errors).toEqual([]);
});
