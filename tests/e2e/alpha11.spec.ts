import { test, expect } from "@playwright/test";
test("Alfa 11 · kaynaklı ders, not ve sınava devam", async ({ page }) => {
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
  await page.getByLabel("Özet türü").selectOption("linked");
  await click("Seçili Kaynaklardan Ders Özeti Çıkar");
  await expect(
    page.getByText("Bağlantılı ders", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  const studio = page.getByLabel("Studio dönüşüm paneli");
  await studio.getByRole("button", { name: "Test", exact: true }).click();
  const a = dialog.getByRole("button", { name: /^A · / });
  const next = dialog.getByRole("button", { name: "Sonraki soru" });
  for (let i = 1; i <= 6; i++) {
    await expect(dialog.getByText(new RegExp("Soru " + i + " / 10"))).toBeVisible();
    await a.click();
    if (i === 1) {
      await dialog.getByText("Kişisel not ekle").click();
      await dialog.getByLabel("Kendi açıklamam").fill("Bu örneği laboratuvarda uygula.");
      await click("Notu sabitle");
      await expect(dialog.getByText("Kişisel not sabitlendi.")).toBeVisible();
    }
    await next.click();
  }
  await expect(dialog.getByText(/Soru 7 \/ 10/)).toBeVisible();
  await close();
  await page.reload();
  await expect(studio.getByText(/Bu örneği laboratuvarda uygula/).first()).toBeVisible();
  await studio
    .getByRole("button", { name: /Testi aç/ })
    .first()
    .click();
  await expect(dialog.getByText(/Soru 7 \/ 10/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await a.click();
  await expect(dialog.getByText("Diğer seçeneklerin gerekçeleri")).toBeVisible();
  await close();
  await page.setViewportSize({ width: 1440, height: 900 });
  await studio
    .getByRole("button", { name: /Testi aç/ })
    .first()
    .click();
  await expect(a).toBeDisabled();
  expect(errors).toEqual([]);
});
