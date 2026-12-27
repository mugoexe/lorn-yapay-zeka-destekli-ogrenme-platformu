import { test, expect } from "@playwright/test";
test("Alfa 5 · karşılaştırma, tablo, grafik, konu, öğretmen ve podcast", async ({ page }) => {
  test.setTimeout(200000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);
  await page.goto("/notebooks");
  await page.getByRole("button", { name: "+ Yeni Not Defteri Oluştur" }).click();
  await page.getByPlaceholder("Örn. Makine Öğrenmesi — Vize Çalışma Defteri").fill("Ölçüm günlüğü");
  await page.getByRole("button", { name: "Oluştur", exact: true }).click();
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const close = async () => {
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  };
  for (const [title, content] of [
    ["Batı", "Güneş İstasyonu 2001 yılında kuruldu. Ortalama sıcaklık 17 derece olarak ölçüldü."],
    [
      "Doğu",
      "Ortalama sıcaklık 22 derece olarak ölçüldü. Nem artışı çiçeklenmeyi hızlandırdı.\nAy;Verim\nMart;55\nNisan;33",
    ],
  ] as const) {
    await click("+ Not oluştur");
    await page.getByPlaceholder(/Kaynak Başlığı/).fill(title);
    await page.getByPlaceholder(/Ders içeriğini/).fill(content);
    await click("Kaynağı Ekle");
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
  }
  await click("Karşılaştır");
  await page.getByLabel("Karşılaştırma konusu").fill("sıcaklık");
  await click("Analiz et");
  await expect(dialog.getByText(/\+5 derece/)).toBeVisible();
  await close();
  await click("Tablo ve grafik");
  await dialog.getByRole("combobox").selectOption({ label: "Doğu" });
  await click("Analiz et");
  await expect(dialog.getByText(/değişim · -22/)).toBeVisible();
  await close();
  await click("+ Kaynak ekle");
  await page.locator("input[type=file]").setInputFiles("tests/fixtures/columns.pdf");
  await expect(page.getByText("columns.pdf", { exact: true }).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Tablo ve grafik");
  await dialog.getByRole("combobox").selectOption({ label: "columns.pdf" });
  await click("Analiz et");
  await expect(dialog.getByText("50%", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1);
  await close();
  await page.setViewportSize({ width: 1440, height: 900 });
  const ask = async (q: string) => {
    await page.getByPlaceholder(/Seçili kaynaklara soru/).fill(q);
    const n = await page.locator("article").count();
    await click("Soruyu gönder");
    await expect(page.locator("article")).toHaveCount(n + 1, { timeout: 70000 });
  };
  await ask("Güneş İstasyonu nedir?");
  await page.reload();
  await ask("Peki hangi yıl kuruldu?");
  await expect(page.getByText(/Önceki konu · Güneş İstasyonu/)).toBeVisible();
  const reply = page.locator("article").last();
  await expect(reply).toContainText("2001");
  await reply.getByRole("button", { name: /^\d+$/ }).first().click();
  await click("Bana sor");
  await page.getByLabel("Boşluğun yanıtı").fill("111");
  await click("Kontrol et");
  await expect(dialog.getByText(/Tekrar dene/)).toBeVisible();
  await page.getByLabel("Boşluğun yanıtı").fill("2001");
  await click("Kontrol et");
  await expect(dialog.getByText(/Doğru!/)).toBeVisible();
  await expect(dialog.getByRole("combobox")).toHaveValue("advanced");
  await close();
  await click("Yeni konu");
  await expect(page.getByText(/Sonraki soruda/)).toBeVisible();
  await click("Sesli Özet");
  await click("MP3 hazırla");
  const audio = dialog.locator("audio");
  await expect(audio).toBeVisible({ timeout: 30000 });
  await expect
    .poll(() => audio.evaluate((a) => (a as HTMLAudioElement).duration))
    .toBeGreaterThan(1);
  await audio.evaluate(async (el) => {
    const a = el as HTMLAudioElement;
    a.muted = true;
    await a.play();
  });
  await expect
    .poll(() => audio.evaluate((el) => (el as HTMLAudioElement).currentTime))
    .toBeGreaterThan(0);
  await audio.evaluate((el) => (el as HTMLAudioElement).pause());
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("link", { name: "MP3 indir" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("lorn-ders.mp3");
  expect(await download.failure()).toBeNull();
  await expect(dialog.getByLabel("MP3 sesi")).toHaveValue("piper");
  await dialog.getByLabel("Doğallık puanı").selectOption("4");
  await dialog.getByLabel("MP3 sesi").selectOption("classic");
  await click("MP3 hazırla");
  await expect(audio).toBeVisible({ timeout: 30000 });
  await expect(dialog.getByLabel("Doğallık puanı")).toHaveValue("");
  await close();
  await page.reload();
  await page.getByLabel("Sohbet hafızası").selectOption({ index: 1 });
  await expect(page.getByText(/Önceki soru ·/)).toBeVisible();
  await click("Konuları unut");
  await click("Onayla");
  await expect(page.getByLabel("Sohbet hafızası")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("article")).toHaveCount(2);
  await expect(page.getByLabel("Sohbet hafızası")).toHaveCount(0);
  expect(errors).toEqual([]);
});
