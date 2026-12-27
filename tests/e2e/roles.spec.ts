import { expect, test } from "@playwright/test";

for (const role of ["STUDENT", "INSTRUCTOR"]) {
  test(role + " hızlı giriş, sınıf yetkisi ve yönetim sınırı", async ({ page }) => {
    const student = role === "STUDENT";
    await page.goto("/login");
    await page.getByRole("button", { name: student ? /Öğrenci:/ : /Eğitmen:/ }).click();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/library/);
    await page.reload();
    expect((await (await page.request.get("/api/auth/session")).json()).user.role).toBe(role);
    if (student) {
      for (const path of ["/", "/library", "/library?tab=classes"]) {
        await page.goto(path);
        await expect(page.getByText(/Yeni Sınıf|Sınıf Oluştur/)).toHaveCount(0);
      }
    }
    await page.goto("/classes");
    await expect(page.getByLabel("Davet kodu")).toBeVisible();
    await expect(page.getByRole("button", { name: "+ Yeni Sınıf Oluştur" })).toHaveCount(
      student ? 0 : 1,
    );
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /403/ })).toBeVisible();
    if (student) {
      await page.goto("/groups");
      await page.getByRole("button", { name: "+ Çalışma Grubu Oluştur" }).click();
      await page.getByLabel("Ad", { exact: true }).fill("Akran grubu " + Date.now());
      await page.getByRole("button", { name: "Kaydet" }).click();
      await expect(page).toHaveURL(/\/classes\/[^/]+$/);
      for (const name of [/Kod:/, /Materyal Ata/, /^Sil$/])
        await expect(page.getByRole("button", { name })).toBeVisible();
    }
  });
}
test("Kayıt ekranında rol seçilemez", async ({ page }) => {
  await page.goto("/register");
  await expect(page.locator('form button[type="submit"]')).toBeVisible();
  await expect(page.locator("form select, form [name=role]")).toHaveCount(0);
});

test("Açık oturumda rol değişikliği yeni istekte uygulanır", async ({ page }) => {
  if (!/^file:.*\/lorn-tests-[^/]+\/test\.db$/.test(process.env.DATABASE_URL ?? ""))
    throw Error("Geçici test veritabanı gerekli");
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  const where = { email: "celal.demir@lorn.edu.tr" };
  try {
    await page.goto("/login");
    await page.getByRole("button", { name: /Eğitmen:/ }).click();
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/library/);
    for (const role of ["INSTRUCTOR", "STUDENT", "INSTRUCTOR"] as const) {
      await db.user.update({ where, data: { role } });
      expect((await (await page.request.get("/api/auth/session")).json()).user.role).toBe(role);
      await page.goto("/classes");
      await expect(page.getByRole("button", { name: "+ Yeni Sınıf Oluştur" })).toHaveCount(
        role === "STUDENT" ? 0 : 1,
      );
    }
  } finally {
    await db.user.update({ where, data: { role: "INSTRUCTOR" } });
    await db.$disconnect();
  }
});
