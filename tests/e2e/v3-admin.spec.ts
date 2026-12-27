import { test, expect } from "@playwright/test";

test("Yönetici panelinde kalıcı kota, rol, iki içerik türü ve denetim günlüğü", async ({
  page,
}) => {
  if (!/^file:.*\/lorn-tests-[^/]+\/test\.db$/.test(process.env.DATABASE_URL ?? ""))
    throw Error("İzole test gerekli");
  await page.goto("/login");
  await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill("admin@lorn.edu.tr");
  await page.getByPlaceholder("••••••••").fill("Lorn2026!");
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/library/);
  await page.goto("/admin");
  await expect(page.getByLabel("LORN Sistem Yöneticisi rolü")).toBeDisabled();
  const role = page.getByLabel("Muharrem Ünal rolü"),
    quota = page.getByLabel("Muharrem Ünal günlük AI kotası");
  await role.selectOption("INSTRUCTOR");
  await quota.fill("147");
  await role.locator("..").getByRole("button", { name: "Kaydet" }).click();
  await expect(
    page.getByText(/Kullanıcı rolü ve günlük AI kotası güncellendi/).first(),
  ).toBeVisible();
  await page.reload();
  await expect(role).toHaveValue("INSTRUCTOR");
  await expect(quota).toHaveValue("147");
  await page.getByRole("button", { name: "Açık İçerik Moderasyonu" }).click();
  for (const title of ["ingilizce", "Machine Learning and AI Operator Course Syllabus"]) {
    const target = page.getByText(title, { exact: true }).first();
    await target.locator("../..").getByRole("button", { name: "Yayından Kaldır" }).click();
    await expect(target).toHaveCount(0);
  }
  await page.getByRole("button", { name: /Güvenlik Denetimi/ }).click();
  await expect(page.getByText("ADMIN_MODERATE_CONTENT", { exact: true })).toHaveCount(2);
  await expect(page.getByText("ADMIN_UPDATE_USER", { exact: true }).first()).toBeVisible();
});
