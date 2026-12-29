import { expect, test } from "@playwright/test";

test("Bugün · tema penceresi ekranı kaplar ve küçük ekranlarda da kapatılabilir", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1360, height: 860 });
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "paper");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/library/);
  await page.goto("/today");
  const trigger = page.getByRole("button", { name: /Görünüm ve göz konforu/ });
  const dialog = page.getByRole("dialog", { name: "Göz Konforu ve Görünüm Teması" });
  const close = dialog.getByRole("button", { name: "Kapat" });
  await trigger.click();
  await expect(dialog).toBeVisible();
  for (const [width, height] of [
    [1360, 860],
    [540, 420],
    [390, 844],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(dialog.locator("button[aria-pressed]")).toHaveCount(2);
    await expect
      .poll(() => dialog.boundingBox(), { timeout: 3000 })
      .toEqual({ x: 0, y: 0, width, height });
    await expect(dialog.getByRole("heading")).toBeInViewport({ ratio: 1 });
    await expect(close).toBeInViewport({ ratio: 1 });
    const panel = dialog.locator(":scope > div");
    const rect = (await panel.boundingBox())!;
    expect(Math.abs(rect.y * 2 + rect.height - height)).toBeLessThan(2);
    expect(Math.abs(rect.x * 2 + rect.width - width)).toBeLessThan(2);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    for (const [name, value] of [
      ["Sıcak Kâğıt", "paper"],
      ["Koyu Kâğıt", "paper-dark"],
    ] as const) {
      const option = dialog.getByRole("button", { name: new RegExp(name) });
      await option.click();
      await expect(option).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("html")).toHaveAttribute("data-theme", value);
      await expect(close).toBeInViewport({ ratio: 1 });
    }
  }
  await close.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await trigger.click();
  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "paper-dark");
});
