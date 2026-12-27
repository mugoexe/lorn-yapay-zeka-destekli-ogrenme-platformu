import { test, expect } from "@playwright/test";

test("Günlük hedef ve kayıtlı ilerleme set düzenlendikten sonra korunur", async ({ page }) => {
  await page.goto("/register");
  await page.getByPlaceholder("Örn. Muharrem Ünal").fill("Plan Öğrencisi");
  await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(`plan-${Date.now()}@lorn.test`);
  await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("Lorn2026!");
  await page.getByRole("button", { name: "Hesap Oluştur" }).click();
  const plan = page.getByRole("region", { name: "Günlük çalışma planı" });
  await plan.getByRole("link", { name: "Set oluştur" }).click();
  const title = page.getByPlaceholder("Örn. Makine Öğrenmesi — Model Başarı Metrikleri");
  await title.fill("Plan testi");
  await page.getByPlaceholder("Örn. Precision (Kesinlik)").first().fill("Kavram");
  await page.getByPlaceholder("Örn. TP / (TP + FP)").first().fill("Tanım");
  await page.getByRole("button", { name: "Seti Oluştur" }).first().click();
  await expect(page).toHaveURL(/\/sets\/(?!new$)[^/]+$/);
  const url = page.url();
  await page.goto("/library");
  await plan.getByRole("link", { name: "Kartlara çalış" }).click();
  await expect(page.locator('[data-card-face="front"]')).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/study"),
  );
  await page.keyboard.press("3");
  await saved;
  await page.goto(url + "/edit");
  await title.fill("Güncel plan");
  await page.getByRole("button", { name: "Değişiklikleri Kaydet" }).first().click();
  await expect(page).toHaveURL(url);
  await page.goto("/library");
  await expect(plan.getByText("Son 9 tekrar")).toBeVisible();
  await expect(plan.getByText("Güncel plan")).toBeVisible();
  await expect(page.getByText("Genç (1)")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
