import { test, expect } from "@playwright/test";

test("3.2 · Yerel Ollama taraması, kaydetmeden gerçek bağlantı ve eski porttan geçiş", async ({
  page,
}) => {
  test.skip(
    process.env.LORN_OLLAMA_LIVE !== "1",
    "Yerel Qwen 2.5 3B ve masaüstü Ollama gerektirir",
  );
  test.setTimeout(150000);
  await page.goto("/login");
  await page.getByRole("button", { name: /Öğrenci:/ }).click();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/library/);
  await page.goto("/settings");
  const local = page.getByRole("button", { name: /Yerel Ollama/ });
  const system = page.getByRole("button", { name: /LORN Yerleşik Motor/ });
  const url = page.getByLabel("AI Servis URL");
  const model = page.getByLabel("AI Model Adı");
  const probe = page.getByRole("button", { name: "Bağlantıyı Test Et" });
  const apply = page.getByRole("button", { name: "AI Tercihini Uygula" });
  const success = page.getByText(/ollama:qwen2\.5:3b bağlantısı başarıyla/).first();
  const failure = page.getByText(/Ollama bağlantısı doğrulanamadı/).first();
  const ready = async () => {
    await expect(page.getByText(/Ollama Aktif/)).toBeVisible({ timeout: 10000 });
    await expect(url).toHaveValue("http://127.0.0.1:11439");
    await expect(model).toHaveValue("qwen2.5:3b");
  };
  await expect(system).toHaveAttribute("aria-pressed", "true");
  await local.click();
  await ready();
  await probe.click();
  await expect(success).toBeVisible({ timeout: 68000 });
  console.log(await success.textContent());
  if (process.env.LORN_AI_SCREENSHOT) {
    const form = probe.locator("xpath=ancestor::form");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await form.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await form.screenshot({ path: process.env.LORN_AI_SCREENSHOT });
  }
  await page.reload();
  await expect(system).toHaveAttribute("aria-pressed", "true");
  await local.click();
  await ready();
  await model.fill("lorn-deneme-invalid:missing");
  await probe.click();
  await expect(failure).toBeVisible();
  await expect(success).toHaveCount(0);
  await model.fill("qwen2.5:3b");
  await expect(failure).toHaveCount(0);
  await url.fill("http://127.0.0.1:1");
  await probe.click();
  await expect(failure).toBeVisible();
  await expect(url).toHaveValue("http://127.0.0.1:1");
  await url.fill("");
  await page.getByRole("button", { name: "Yerel Modelleri Tara" }).click();
  await ready();
  for (const port of [11434, 11439]) {
    await url.fill("http://127.0.0.1:" + port);
    await apply.click();
    await expect(page.getByText("Yapay zekâ tercihiniz kaydedildi.").first()).toBeVisible();
    await page.reload();
    await expect(local).toHaveAttribute("aria-pressed", "true");
    await ready();
  }
});
