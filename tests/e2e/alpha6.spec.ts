import { test, expect } from "@playwright/test";
test("Alfa 6 · üç grafik türü mobil PDF analizi", async ({ page }) => {
  test.setTimeout(70000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
  await page.getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri").fill("Grafikler");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click({ timeout: 10000 });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 10000 });
  const dialog = page.getByRole("dialog");
  const close = async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^Kaynaklar \(/ }).click();
  for (const [kind, title] of [
    ["line", "Çizgi"],
    ["pie", "Pasta"],
    ["bar", "Sütun"],
  ] as const) {
    await click("+ Kaynak ekle");
    await page.locator("input[type=file]").setInputFiles("tests/fixtures/" + kind + ".pdf");
    await expect(page.getByText(kind + ".pdf", { exact: true }).first()).toBeVisible();
    await click("Tablo ve grafik");
    await dialog.getByRole("combobox").selectOption({ label: kind + ".pdf" });
    await click("Analiz et");
    await expect(
      dialog.getByRole("heading", { name: title + " grafiği", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1);
    await close();
  }
  expect(errors).toEqual([]);
});
