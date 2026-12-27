import { test, expect } from "@playwright/test";
test("Karma PDF yüklenir, tarama yanıtı ikinci sayfaya bağlanır", async ({ page }) => {
  test.setTimeout(120000);
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
  await page
    .getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri")
    .fill("Karma tarama deneyi");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click();
  await page.getByRole("button", { name: "+ Kaynak ekle" }).click();
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/mixed.pdf");
  await expect(page.getByText("mixed.pdf", { exact: true }).first()).toBeVisible({
    timeout: 30000,
  });
  await page
    .getByPlaceholder(/Seçili kaynaklara soru/)
    .fill("Ölçüm sonucu kaç nanometre olarak kaydedildi?");
  await page.getByRole("button", { name: "Soruyu gönder" }).click();
  const chat = page.getByLabel("Atıflı özet ve sohbet alanı");
  await expect(chat.getByText(/742/).first()).toBeVisible({ timeout: 70000 });
  await chat
    .getByRole("button", { name: /^[1-5]$/ })
    .first()
    .click();
  await expect(page.getByRole("link", { name: /PDF’de sayfayı aç/ })).toHaveAttribute(
    "href",
    /#page=2$/,
  );
  await expect(page.getByRole("dialog").getByText(/742/).first()).toBeVisible();
});
