import { test, expect } from "@playwright/test";
test("Alfa 8 · 42 slayt, dört özet, harita, kart ve podcast", async ({ page }) => {
  test.skip(!process.env.LORN_COURSE_PDF);
  test.setTimeout(225000);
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
  await expect(page.getByText(/03_Hafta_Yapay/).first()).toBeVisible({ timeout: 30000 });
  const ask = async (q: string, n: number) => {
    await page.getByPlaceholder(/Seçili kaynaklara soru/).fill(q);
    await click("Soruyu gönder");
    await expect(page.locator("article")).toHaveCount(n, { timeout: 70000 });
    return page.locator("article").last();
  };
  const first = await ask("bu pdf i bana özetle", 1);
  await expect(first).toContainText("42 sayfa incelendi");
  await expect(first).toContainText("Exponential Backoff");
  await first.getByRole("button", { name: "36", exact: true }).first().click();
  await expect(dialog.getByRole("link", { name: /PDF’de sayfayı aç/ })).toHaveAttribute(
    "href",
    /#page=36$/,
  );
  await close();
  await click("Seçili Kaynaklardan Ders Özeti Çıkar");
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.locator("article").last()).toContainText("42 sayfa incelendi");
  await page.reload();
  await page.setViewportSize({ width: 390, height: 844 });
  const last = await ask("Exponential Backoff konusunu örnekle açıkla", 3);
  await expect(last).toContainText("1 sn → 2 sn → 4 sn");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1);

  let count = 3;
  for (const [value, name] of [
    ["short", "Kısa özet"],
    ["academic", "Akademik özet"],
    ["exam", "Sınava hazırlık"],
  ] as const) {
    await page.getByLabel("Özet türü").selectOption(value);
    await click("Seçili Kaynaklardan Ders Özeti Çıkar");
    await expect(page.locator("article")).toHaveCount(++count);
    await expect(
      page.locator("article").last().getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  const exam = page.locator("article").last();
  await expect(exam.getByText("Dersten çıkış soruları", { exact: true })).toBeHidden();
  await exam.getByText("Cevap anahtarı", { exact: true }).click();
  await expect(exam.getByText("Dersten çıkış soruları", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Studio & Notlar/ }).click();
  const studio = page.getByLabel("Studio dönüşüm paneli");
  await studio.getByRole("button", { name: "Zihin Haritası" }).click();
  await dialog.getByLabel("Bağlantıları incele").selectOption({ label: "Retry" });
  await dialog.locator("summary").filter({ hasText: "Idempotency" }).first().click();
  await expect(dialog.getByText(/s.35$/).first()).toBeVisible();
  await close();
  await page.setViewportSize({ width: 1440, height: 900 });
  await studio.getByRole("button", { name: "Bilgi Kartları" }).click();
  await expect(dialog.getByText("Kaynaklı taslak · 21 kart seçili")).toBeVisible();
  await expect(dialog.getByText("İpucu ·", { exact: true })).toHaveCount(21);
  await close();
  await studio.getByRole("button", { name: "Sesli Özet" }).click();
  await expect(dialog.getByText(/Dersi bitirmeden ana noktaları/)).toBeVisible();
  await click("MP3 hazırla");
  await expect(dialog.locator("audio")).toBeVisible({ timeout: 68000 });
  await expect
    .poll(() => dialog.locator("audio").evaluate((a) => (a as HTMLAudioElement).duration))
    .toBeGreaterThan(90);
  await close();
  expect(errors).toEqual([]);
});
