import { expect, test } from "@playwright/test";

test("Eski tema tercihleri açık ve koyu kâğıda eşlenir", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(242, 239, 233)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(41, 42, 40)");
  for (const theme of ["sepia", "midnight", "light", "slate", "paper", "paper-dark", "unknown"]) {
    await page.evaluate((id) => localStorage.setItem("lorn-theme", id), theme);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      ["midnight", "slate", "paper-dark"].includes(theme) ? "paper-dark" : "paper",
    );
    expect(await page.evaluate(() => localStorage.getItem("lorn-theme"))).toBe(theme);
    expect(await page.locator("html").evaluate((el) => el.classList.contains("dark"))).toBe(
      ["midnight", "slate", "paper-dark"].includes(theme),
    );
  }
});

test("Kaynak defteri ve kart düzenleyici pencere genişliğine uyum sağlar", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/library/);
  const fits = async () => {
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
  };
  await page.goto("/notebooks/seed-notebook-ml");
  const sources = page.getByLabel("Kaynaklar paneli");
  const answer = page.getByLabel("Atıflı özet ve sohbet alanı");
  const studio = page.getByLabel("Studio dönüşüm paneli");
  await expect(answer).toHaveCSS("background-color", "rgb(250, 248, 244)");
  await expect(answer).toHaveCSS("border-top-color", "rgb(221, 216, 207)");
  await expect(page.getByRole("button", { name: "Soruyu gönder" })).toHaveCSS(
    "background-color",
    "rgb(51, 87, 80)",
  );
  for (const width of [1360, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    for (const panel of [sources, answer, studio]) await expect(panel).toBeInViewport();
    const [left, center, right] = await Promise.all(
      [sources, answer, studio].map(async (panel) => (await panel.boundingBox())!),
    );
    expect(left!.x + left!.width).toBeLessThan(center!.x);
    expect(center!.x + center!.width).toBeLessThan(right!.x);
    expect(center!.width).toBeGreaterThan(Math.max(left!.width, right!.width));
    await fits();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^Kaynaklar \(/ }).click();
  await expect(sources).toBeVisible();
  await page.getByRole("button", { name: /Studio & Notlar/ }).click();
  await expect(studio).toBeVisible();
  await fits();
  await page.goto("/sets/new");
  const front = page.getByLabel("Terim (Ön Yüz)").first();
  const back = page.getByLabel("Tanım (Arka Yüz)").first();
  await front.fill("ATP");
  await back.fill("Enerji aktarımı");
  for (const width of [1440, 540, 390]) {
    await page.setViewportSize({ width, height: 680 });
    const a = (await front.boundingBox())!,
      b = (await back.boundingBox())!;
    if (width > 768) expect(a.x + a.width).toBeLessThan(b.x);
    else expect(a.y + a.height).toBeLessThan(b.y);
    await expect(back).toHaveValue("Enerji aktarımı");
    await fits();
  }
});

test("Eski simge önbelleği, ana sayfa ve ayarlardaki tema eşleşmesi", async ({ page }) => {
  await page.goto("/login");
  await page.evaluate(async () => {
    const cache = await caches.open("lorn-pwa-v3.0.0-alpha.10");
    await cache.put("/icons/lorn-icon.svg", new Response("old-logo"));
  });
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/library/);
  const mark = page.locator("header svg[data-lorn-mark]");
  await expect(mark.locator("path")).toHaveAttribute("stroke", "#64D8C5");
  await expect(mark.locator("rect").last()).toHaveAttribute("fill", "#64D8C5");
  const daily = page.getByLabel("Günlük çalışma planı");
  await expect(daily).toHaveCSS("background-image", "none");
  await expect(daily).toHaveCSS("background-color", "rgb(250, 248, 244)");
  await page.goto("/settings");
  const choice = page.getByRole("button", { name: /Koyu Kâğıt/ });
  await choice.click();
  const trigger = page.getByRole("button", { name: /Görünüm ve göz konforu/ });
  await expect(trigger).toHaveAttribute("title", /Koyu Kâğıt/);
  await page.reload();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(29, 30, 28)");
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Sıcak Kâğıt/ }).click();
  await page.keyboard.press("Escape");
  await expect(choice).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: /Sıcak Kâğıt/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
