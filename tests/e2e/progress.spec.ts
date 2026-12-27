import { test, expect, type Page } from "@playwright/test";
async function register(page: Page) {
  await page.goto("/register");
  await page.getByPlaceholder("Örn. Muharrem Ünal").fill("Gelişim Öğrencisi");
  await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`progress-${Date.now()}@lorn.test`);
  await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
  await page.getByRole("button", { name: "Hesap Oluştur" }).click();
  await expect(page).toHaveURL(/library/);
}
test("300 kartta sayfa geçişi, arama, XP, koç ve zor kart turu", async ({ page }) => {
  await page.goto("/progress");
  await expect(page).toHaveURL(/login/);
  await register(page);
  await page.goto("/sets/new");
  await page.getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri").fill("Biyoloji");
  await page.getByRole("button", { name: /Metinden Toplu/ }).click();
  await page
    .getByRole("textbox", { name: /Toplu Kart İçe/ })
    .fill(Array.from({ length: 300 }, (_, i) => `Terim ${i + 1},Tanım ${i + 1}`).join("\n"));
  await page.getByRole("button", { name: "Kartları Sete Ekle" }).click();
  const terms = page.getByPlaceholder("Örn. Precision (Kesinlik)");
  await expect(terms).toHaveCount(20);
  await terms.first().fill("Hücre");
  await page.getByLabel("Kart sayfası").selectOption("14");
  await expect(terms.last()).toHaveValue("Terim 300");
  await terms.last().fill("Mitokondri");
  await page.getByRole("button", { name: "Seti Oluştur" }).first().click();
  await expect(page).toHaveURL(/\/sets\/(?!new$)[^/]+$/);
  await expect(page.getByText("Hücre", { exact: true })).toBeVisible();
  await page.getByLabel("Set içinde ara").fill("MİTOKONDRİ");
  await expect(page.getByText("Mitokondri", { exact: true })).toBeVisible();
  await page.goto(page.url() + "/study");
  await expect(page.locator('[data-card-face="front"]')).toBeVisible();
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/study"),
  );
  await page.keyboard.press("2");
  await response;
  await page.goto("/progress");
  await expect(page.getByText("5 XP", { exact: true })).toBeVisible();
  await expect(page.getByText("Açıldı", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "5 dk", exact: true }).click();
  await page.getByRole("button", { name: "Bana plan hazırla" }).click();
  await expect(page.getByText("Yerel çalışma planı")).toBeVisible();
  await expect(page.getByText(/4 dakika •/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "Zor kartları çalış" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "1");
  await expect(page.locator('[data-card-face="front"]')).toContainText("Hücre");
  await page.keyboard.press("3");
  await expect(page.getByText(/\+5 XP/)).toBeVisible();
});
