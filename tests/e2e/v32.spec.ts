import { test, expect } from "@playwright/test";
test("3.2 · Hızlı kayıt, kapatıp açma ve mobil defter", async ({ context, page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/library/);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: /Profil Ayarları/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Anlık Veritabanı Yedeği Al" })).toHaveCount(0);
  const response = await page.request.get(
    "/api/desktop/backups/lorn-manual-20000101000000-abcdef.db",
  );
  expect(response.status()).toBe(403);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/notebooks");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await page.goto("/notes");
  await page.getByRole("button", { name: "Yeni Sayfa", exact: true }).first().click();
  await expect(page).toHaveURL(/notes\//);
  let p = page;
  const url = p.url();
  const title = () => p.getByPlaceholder("Sayfa Başlığı...");
  const body = () => p.locator('[id^="note-block-"] textarea').first();
  await title().fill("Başlık");
  await title().press("End");
  await title().pressSequentially(" hızlı giriş", { delay: 30 });
  await expect(p.getByText("Cihaza Kaydedildi")).toBeVisible();
  await p.reload();
  await expect(title()).toHaveValue("Başlık hızlı giriş");
  for (const delay of [50, 90, 120]) {
    await title().fill("Ders " + delay);
    await body().fill("Paragraf " + delay);
    await p.waitForTimeout(delay);
    await p.close();
    p = await context.newPage();
    await p.goto(url);
    await expect(title()).toHaveValue("Ders " + delay);
    await expect(body()).toHaveValue("Paragraf " + delay);
    await expect(p.getByText("Cihaza Kaydedildi")).toBeVisible();
    await p.reload();
    await expect(body()).toHaveValue("Paragraf " + delay);
  }
  for (let i = 0; i < 3; i++) {
    const t = "Yenile " + i;
    await title().fill(t);
    await body().fill(t);
    await p.reload();
    await expect(body()).toHaveValue(t);
    await expect(title()).toHaveValue(t);
    await expect(p.getByText("Cihaza Kaydedildi")).toBeVisible();
  }
  await p.close();
});
