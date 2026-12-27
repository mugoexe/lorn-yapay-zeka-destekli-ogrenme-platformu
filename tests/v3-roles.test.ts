import { it, expect, afterEach } from "vitest";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { registerUser } from "@/features/auth/service";
import {
  assertSetReadAccess,
  assertNotebookReadAccess,
  assertClassOwnership,
} from "@/server/auth/guards";
import {
  createClassGroupForUser as create,
  deleteClassGroupForUser as remove,
  getLibraryViewData,
} from "@/features/library/service";
import { createStudySetForUser, updateStudySetForUser } from "@/features/sets/service";
import {
  assignResourceToClass as assign,
  joinClassByInviteCode as join,
  getClassDetailForUser as detail,
  leaveClassGroup,
  listClassesOrGroupsForUser as list,
} from "@/features/social/service";
import { enableResourceShareLink } from "@/features/social/share-service";
import { updateUserRoleAndQuotaByAdmin } from "@/features/admin/service";

const ids: string[] = [];
async function actor(role: AuthenticatedActor["role"]): Promise<AuthenticatedActor> {
  const user = await db.user.create({
    data: {
      email: crypto.randomUUID() + "@lorn.test",
      name: "Test " + role,
      passwordHash: "mock",
      role,
    },
  });
  ids.push(user.id);
  return { id: user.id, name: user.name, email: user.email, role };
}
afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: ids.splice(0) } } });
});
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ statusCode: 403 });
const input = { title: "Ders materyali", cards: [{ term: "Alan", definition: "Örnek" }] };
it("Kayıt rolü yalnız öğrenci olabilir. Eğitmen atamasını yönetici yapar", async () => {
  const data = {
    email: crypto.randomUUID() + "@lorn.test",
    name: "Deneme öğrenci",
    password: "Password123!",
  };
  for (const role of ["INSTRUCTOR", "ADMIN"])
    await expect(registerUser({ ...data, role })).rejects.toMatchObject({ statusCode: 400 });
  const student = await registerUser(data);
  ids.push(student.id);
  expect(student.role).toBe("STUDENT");
  const args = { userId: student.id, role: "INSTRUCTOR", aiDailyLimit: 50 };
  await denied(updateUserRoleAndQuotaByAdmin(args, student));
  await denied(updateUserRoleAndQuotaByAdmin(args, await actor("INSTRUCTOR")));
  expect((await updateUserRoleAndQuotaByAdmin(args, await actor("ADMIN"))).role).toBe("INSTRUCTOR");
});
it("Öğrenci sınıf oluşturamaz. Eğitmen kendi sınıfını yönetir, diğer eğitmen katılınca üye kalır", async () => {
  const student = await actor("STUDENT"),
    teacher = await actor("INSTRUCTOR"),
    other = await actor("INSTRUCTOR");
  await denied(create({ name: "Deneme" }, student));
  await denied(create({ name: "Deneme", isStudyGroup: false }, student));
  expect(await db.classGroup.count({ where: { ownerId: student.id } })).toBe(0);
  const group = await create({ name: "Ders" }, teacher);
  expect((await detail(group.id, teacher)).group.inviteCode).toBe(group.inviteCode);
  for (const member of [student, other]) {
    await denied(detail(group.id, member));
    await join({ inviteCode: group.inviteCode }, member);
    expect((await join({ inviteCode: group.inviteCode }, member)).alreadyMember).toBe(true);
    const info = await detail(group.id, member);
    expect(info).toMatchObject({
      isOwner: false,
      canAssign: false,
      canLeave: true,
      assignableSets: [],
      assignableNotebooks: [],
      group: { inviteCode: "" },
    });
    expect(JSON.stringify(await list(false, member))).not.toContain(group.inviteCode);
    expect(
      JSON.stringify((await getLibraryViewData({ tab: "classes" }, member)).classes),
    ).not.toContain(group.inviteCode);
    await denied(remove({ id: group.id }, member));
    await denied(assertClassOwnership(group.id, member));
    const set = await createStudySetForUser(input, member);
    await denied(assign({ classId: group.id, resourceType: "SET", resourceId: set.id }, member));
    await denied(createStudySetForUser({ ...input, classId: group.id }, member));
    await denied(updateStudySetForUser({ ...input, id: set.id, classId: group.id }, member));
  }
  await remove({ id: group.id }, teacher);
  expect(await db.classGroup.findUnique({ where: { id: group.id } })).toBeNull();
});
it("Sınıf seti ve defteri yalnız üyeler okur. Özel materyal başlıkları gizlidir, ayrılan erişimini kaybeder", async () => {
  const a = await actor("INSTRUCTOR"),
    s = await actor("STUDENT");
  const g = await create({ name: "Fizik" }, a);
  const classId = g.id;
  await join({ inviteCode: g.inviteCode }, s);
  const set = await createStudySetForUser({ ...input, classId }, a);
  const nb = await db.notebook.create({ data: { title: "Özel", ownerId: a.id, classId } });
  const mine = await db.notebook.create({ data: { title: "Benim", ownerId: s.id, classId } });
  await denied(assign({ classId, resourceType: "NOTEBOOK", resourceId: mine.id }, s));
  await denied(
    enableResourceShareLink(
      { resourceType: "NOTEBOOK", resourceId: mine.id, visibility: "CLASS_ONLY" },
      s,
    ),
  );
  await denied(assign({ classId, resourceType: "NOTEBOOK", resourceId: mine.id }, a));
  expect(await detail(classId, s)).toMatchObject({ studySets: [], notebooks: [] });
  await assign({ classId, resourceType: "SET", resourceId: set.id }, a);
  await assign({ classId, resourceType: "NOTEBOOK", resourceId: nb.id }, a);
  expect((await assertSetReadAccess(set.id, s)).id).toBe(set.id);
  expect((await assertNotebookReadAccess(nb.id, s)).id).toBe(nb.id);
  await leaveClassGroup({ classId }, s);
  await denied(leaveClassGroup({ classId }, s));
  await denied(assertSetReadAccess(set.id, s));
  await denied(assertNotebookReadAccess(nb.id, s));
  await denied(detail(classId, s));
});
it("Akran grubunda öğrenci kurucu ve üye kendi materyalini paylaşabilir. Yönetim kurucuda kalır", async () => {
  const a = await actor("STUDENT"),
    b = await actor("STUDENT");
  const g = await create({ name: "Akran", isStudyGroup: true }, a);
  const classId = g.id;
  const set = await createStudySetForUser(input, b);
  const payload = { classId, resourceType: "SET", resourceId: set.id };
  await denied(assign(payload, b));
  await join({ inviteCode: g.inviteCode }, b);
  expect(await detail(classId, b)).toMatchObject({ canAssign: true, isOwner: false });
  await assign(payload, b);
  expect((await detail(classId, a)).studySets[0]?.id).toBe(set.id);
  await denied(remove({ id: classId }, b));
  await leaveClassGroup({ classId }, b);
  await denied(assign(payload, b));
  await remove({ id: classId }, a);
});
it("Rolü öğrenciye düşen kurucunun yönetimi kapanır. Yönetici erişimi korunur", async () => {
  const teacher = await actor("INSTRUCTOR"),
    admin = await actor("ADMIN");
  const g = await create({ name: "Kimya" }, teacher);
  await updateUserRoleAndQuotaByAdmin(
    { userId: teacher.id, role: "STUDENT", aiDailyLimit: 50 },
    admin,
  );
  const former: AuthenticatedActor = { ...teacher, role: "STUDENT" };
  await denied(remove({ id: g.id }, former));
  expect(await detail(g.id, former)).toMatchObject({
    isOwner: false,
    canAssign: false,
    canLeave: false,
    group: { inviteCode: "" },
  });
  expect((await detail(g.id, admin)).isOwner).toBe(true);
  await remove({ id: g.id }, admin);
});
