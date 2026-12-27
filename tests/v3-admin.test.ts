import { it, expect, afterEach } from "vitest";
import { db } from "@/server/db";
import {
  getAdminDashboardData as dashboard,
  moderatePublicResourceByAdmin as moderate,
  updateUserRoleAndQuotaByAdmin as update,
} from "@/features/admin/service";

const ids: string[] = [];
async function user(role: "ADMIN" | "STUDENT" | "INSTRUCTOR") {
  const name = crypto.randomUUID(),
    email = name + "@lorn.test";
  const { id } = await db.user.create({ data: { name, email, passwordHash: "mock", role } });
  ids.push(id);
  return { id, name, email, role };
}
afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: ids.splice(0) } } });
});
it("Rol, kota, AI günlüğü ve yönetim verileri", async () => {
  const admin = await user("ADMIN"),
    student = await user("STUDENT");
  const data = { userId: student.id, role: "ADMIN", aiDailyLimit: 5000 };
  for (const actor of [student, await user("INSTRUCTOR")]) {
    for (const call of [
      () => dashboard(actor),
      () => update(data, actor),
      () => moderate({ resourceId: "x", resourceType: "SET", reason: "test" }, actor),
    ])
      await expect(call()).rejects.toMatchObject({ statusCode: 403 });
  }
  for (const aiDailyLimit of [-1, 0.5, 5001])
    await expect(update({ ...data, aiDailyLimit }, admin)).rejects.toMatchObject({
      statusCode: 400,
    });
  await expect(update({ ...data, userId: admin.id, role: "STUDENT" }, admin)).rejects.toMatchObject(
    { code: "SELF_DEMOTE_BLOCKED" },
  );
  expect(await update(data, admin)).toMatchObject({ role: "ADMIN", aiDailyLimit: 5000 });
  expect(await update({ ...data, role: "STUDENT", aiDailyLimit: 0 }, admin)).toMatchObject({
    role: "STUDENT",
    aiDailyLimit: 0,
  });
  await db.aiUsageLog.create({
    data: {
      userId: student.id,
      feature: student.id,
      model: "local",
      cacheHit: true,
      promptTokens: 7,
      completionTokens: 8,
    },
  });
  const panel = await dashboard(admin);
  expect(panel.aiStats.todayCacheHits).toBeGreaterThan(0);
  expect(panel.aiStats.recentLogs.find((x) => x.feature === student.id)).toMatchObject({
    cacheHit: true,
    promptTokens: 7,
    completionTokens: 8,
  });
  expect(JSON.stringify(panel)).not.toContain("passwordHash");
  expect(
    await db.auditLog.count({ where: { actorId: admin.id, action: "ADMIN_UPDATE_USER" } }),
  ).toBe(2);
});
it.each(["SET", "NOTEBOOK"])(
  "%s moderasyonu yalnızca açık içerikte bir kez uygulanır",
  async (resourceType) => {
    const admin = await user("ADMIN"),
      owner = await user("STUDENT");
    for (const visibility of ["PRIVATE", "CLASS_ONLY", "PUBLIC"]) {
      const data = {
        ownerId: owner.id,
        title: crypto.randomUUID(),
        visibility,
        shareToken: crypto.randomUUID(),
      };
      const { id } =
        resourceType === "SET"
          ? await db.studySet.create({ data })
          : await db.notebook.create({ data });
      const input = { resourceType, resourceId: id, reason: "Denetim testi" };
      await expect(moderate({ ...input, reason: " " }, admin)).rejects.toMatchObject({
        statusCode: 400,
      });
      const open = visibility === "PUBLIC";
      if (open) await moderate(input, admin);
      await expect(moderate(input, admin)).rejects.toMatchObject({ statusCode: 404 });
      const where = { id };
      const row =
        resourceType === "SET"
          ? await db.studySet.findUnique({ where })
          : await db.notebook.findUnique({ where });
      expect(row).toMatchObject({
        visibility: open ? "PRIVATE" : visibility,
        shareToken: open ? null : data.shareToken,
      });
      expect(await db.auditLog.count({ where: { actorId: admin.id, targetId: id } })).toBe(
        open ? 1 : 0,
      );
      expect(
        await db.notification.count({
          where: { userId: owner.id, body: { contains: data.title } },
        }),
      ).toBe(open ? 1 : 0);
    }
  },
);
