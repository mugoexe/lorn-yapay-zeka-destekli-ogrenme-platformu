import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { registerUser } from "@/features/auth/service";
import { createClassGroupForUser } from "@/features/library/service";
import { createStudySetForUser } from "@/features/sets/service";
import { addPastedSourceForUser, createNotebookForUser } from "@/features/notebook-studio/service";
import {
  assignResourceToClass,
  getClassDetailForUser,
  joinClassByInviteCode,
  leaveClassGroup,
} from "@/features/social/service";
import {
  cloneSharedResourceToLibrary,
  enableResourceShareLink,
  getSharedResourceByToken,
} from "@/features/social/share-service";
import {
  listNotificationsForUser,
  markAllNotificationsReadForUser,
  markNotificationReadForUser,
} from "@/features/social/notifications-service";
import {
  getAdminDashboardData,
  moderatePublicResourceByAdmin,
  updateUserRoleAndQuotaByAdmin,
} from "@/features/admin/service";
import {
  deleteUserAccountKvkk,
  exportUserKvkkData,
  updateUserProfile,
} from "@/features/account/service";
import { adminUpdateUserSchema } from "@/features/admin/schemas";
import { deleteAccountKvkkSchema } from "@/features/account/schemas";
import { joinClassByCodeSchema } from "@/features/social/schemas";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

async function testInstructor(data: {
  name: string;
  email: string;
  password: string;
  role: "INSTRUCTOR";
}): Promise<AuthenticatedActor> {
  const actor = await registerUser({ ...data, role: "STUDENT" });
  await db.user.update({ where: { id: actor.id }, data: { role: data.role } });
  return { ...actor, role: data.role };
}

describe("Faz 8 — Sınıflar, Çalışma Grupları, Paylaşım/Klonlama, Bildirimler, Admin RBAC ve KVKK", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it(".strict() Zod şemaları tanımsız yabancı alanları reddeder", () => {
    expect(joinClassByCodeSchema.safeParse({ inviteCode: "ABCD1234", extra: true }).success).toBe(
      false,
    );
    expect(
      adminUpdateUserSchema.safeParse({
        userId: "u1",
        role: "INSTRUCTOR",
        aiDailyLimit: 100,
        hack: 1,
      }).success,
    ).toBe(false);
    expect(
      deleteAccountKvkkSchema.safeParse({
        confirmationText: "HESABIMI SIL",
        bypass: true,
      }).success,
    ).toBe(false);
  });

  it("Sınıf/grup oluşturma, davet koduyla katılım, materyal atama ve bildirim akışı uçtan uca çalışır", async () => {
    const tag = `${Date.now()}-social`;
    const instructor = await testInstructor({
      name: "Öğr. Gör. Celal Test",
      email: `faz8-inst-${tag}@lorn.test`,
      password: "Password123!",
      role: "INSTRUCTOR",
    });
    const student = await registerUser({
      name: "Öğrenci Muharrem Test",
      email: `faz8-stu-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const outsider = await registerUser({
      name: "Dış Kullanıcı",
      email: `faz8-out-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const classGroup = await createClassGroupForUser(
      {
        name: "Yapay Zekâ ve Bulut Teknolojileri",
        description: "Bartın MYO Ders Sınıfı",
        isStudyGroup: false,
      },
      instructor,
    );

    expect(classGroup.inviteCode).toHaveLength(8);

    // Üye olmayan dış kullanıcı sınıf detayını göremez (IDOR -> 403)
    await expect(getClassDetailForUser(classGroup.id, outsider)).rejects.toMatchObject({
      statusCode: 403,
    });

    // Öğrenci küçük harfli davet koduyla katılır (normalize edilmeli)
    const joinRes = await joinClassByInviteCode(
      { inviteCode: classGroup.inviteCode.toLowerCase() },
      student,
    );
    expect(joinRes.alreadyMember).toBe(false);
    expect(joinRes.classId).toBe(classGroup.id);

    // Eğitmen bir bilgi kartı seti oluşturup sınıfa atar
    const studySet = await createStudySetForUser(
      {
        title: "Bulut Bilişim Temelleri",
        description: "IaaS, PaaS, SaaS",
        visibility: "PRIVATE",
        cards: [
          { term: "IaaS", definition: "Altyapı Hizmeti", hint: "Sanal makineler" },
          { term: "PaaS", definition: "Platform Hizmeti", hint: "Uygulama çalışma ortamı" },
        ],
      },
      instructor,
    );

    await assignResourceToClass(
      {
        classId: classGroup.id,
        resourceType: "SET",
        resourceId: studySet.id,
      },
      instructor,
    );

    // Öğrencinin bildirim merkezine sınıf materyal bildirimi düşmüş olmalı
    const studentNotifs = await listNotificationsForUser(student);
    expect(studentNotifs.unreadCount).toBeGreaterThanOrEqual(1);
    const firstNotif = studentNotifs.items[0];
    expect(firstNotif?.title).toContain("Yeni Materyal");

    // Tekil ve toplu okundu işaretleme
    if (firstNotif) {
      await markNotificationReadForUser({ id: firstNotif.id }, student);
    }
    await markAllNotificationsReadForUser(student);
    const afterRead = await listNotificationsForUser(student);
    expect(afterRead.unreadCount).toBe(0);

    // Kurucu kendi sınıfından ayrılamaz (400), üye öğrenci ayrılabilir
    await expect(leaveClassGroup({ classId: classGroup.id }, instructor)).rejects.toMatchObject({
      statusCode: 400,
    });
    const left = await leaveClassGroup({ classId: classGroup.id }, student);
    expect(left.leftClassId).toBe(classGroup.id);

    await db.user.deleteMany({
      where: { id: { in: [instructor.id, student.id, outsider.id] } },
    });
  });

  it("Kriptografik paylaşım bağlantısı CLASS_ONLY/PUBLIC görünürlüğünü denetler ve seti/defteri klonlar", async () => {
    const tag = `${Date.now()}-share`;
    const author = await registerUser({
      name: "Paylaşan Öğrenci",
      email: `faz8-author-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const cloner = await registerUser({
      name: "Kopyalayan Öğrenci",
      email: `faz8-cloner-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const set = await createStudySetForUser(
      {
        title: "Derin Öğrenme Formülleri",
        description: "Aktivasyon fonksiyonları",
        visibility: "PRIVATE",
        cards: [
          { term: "ReLU", definition: "max(0, x)", hint: "" },
          { term: "Sigmoid", definition: "1 / (1 + e^-x)", hint: "" },
        ],
      },
      author,
    );

    // Sınıfa atanmamış set CLASS_ONLY paylaşılamaz (400)
    await expect(
      enableResourceShareLink(
        { resourceType: "SET", resourceId: set.id, visibility: "CLASS_ONLY" },
        author,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    // PUBLIC paylaşım bağlantısı üret
    const shareInfo = await enableResourceShareLink(
      { resourceType: "SET", resourceId: set.id, visibility: "PUBLIC" },
      author,
    );
    expect(shareInfo.shareToken.length).toBeGreaterThanOrEqual(24);

    // Misafir önizleyebilir
    const guestPreview = await getSharedResourceByToken(shareInfo.shareToken, null);
    expect(guestPreview.resourceType).toBe("SET");
    if (guestPreview.resourceType === "SET") {
      expect(guestPreview.cards).toHaveLength(2);
    }

    // Başka öğrenci kendi kütüphanesine klonlar
    const cloned = await cloneSharedResourceToLibrary({ shareToken: shareInfo.shareToken }, cloner);
    expect(cloned.resourceType).toBe("SET");
    const clonedDb = await db.studySet.findUnique({
      where: { id: cloned.clonedId },
      include: { cards: true },
    });
    expect(clonedDb?.ownerId).toBe(cloner.id);
    expect(clonedDb?.visibility).toBe("PRIVATE");
    expect(clonedDb?.cards).toHaveLength(2);

    // Notebook paylaşımı ve klonlama
    const nb = await createNotebookForUser(
      { title: "Paylaşılan Sentez Defteri", description: "Özetli defter", folderId: null },
      author,
    );
    await addPastedSourceForUser(
      {
        notebookId: nb.id,
        title: "Not1.txt",
        content: "Denetimli öğrenme etiketli verilerle model eğitir.",
        sourceType: "TEXT",
      },
      author,
    );
    const nbShare = await enableResourceShareLink(
      { resourceType: "NOTEBOOK", resourceId: nb.id, visibility: "PUBLIC" },
      author,
    );
    const clonedNb = await cloneSharedResourceToLibrary({ shareToken: nbShare.shareToken }, cloner);
    expect(clonedNb.resourceType).toBe("NOTEBOOK");

    await db.user.deleteMany({ where: { id: { in: [author.id, cloner.id] } } });
  });

  it("ADMIN yönetim paneli STUDENT/INSTRUCTOR rollerini 403 ile engeller, rol/kota ve moderasyonu AuditLog ile kaydeder", async () => {
    const tag = `${Date.now()}-admin`;
    const student = await registerUser({
      name: "Normal Öğrenci",
      email: `faz8-std-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const instructor = await testInstructor({
      name: "Normal Eğitmen",
      email: `faz8-ins-${tag}@lorn.test`,
      password: "Password123!",
      role: "INSTRUCTOR",
    });
    const adminUser = await registerUser({
      name: "Sistem Yöneticisi",
      email: `faz8-adm-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    await db.user.update({ where: { id: adminUser.id }, data: { role: "ADMIN" } });
    const adminActor: AuthenticatedActor = { ...adminUser, role: "ADMIN" };

    // STUDENT ve INSTRUCTOR /admin verilerine erişemez (403)
    await expect(getAdminDashboardData(student)).rejects.toMatchObject({ statusCode: 403 });
    await expect(getAdminDashboardData(instructor)).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      updateUserRoleAndQuotaByAdmin(
        { userId: student.id, role: "ADMIN", aiDailyLimit: 500 },
        instructor,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // ADMIN kendi rolünü düşüremez (400)
    await expect(
      updateUserRoleAndQuotaByAdmin(
        { userId: adminActor.id, role: "STUDENT", aiDailyLimit: 50 },
        adminActor,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    // ADMIN kullanıcı rolünü ve günlük AI kotasını güncelleyebilir
    const updatedUser = await updateUserRoleAndQuotaByAdmin(
      { userId: student.id, role: "INSTRUCTOR", aiDailyLimit: 120 },
      adminActor,
    );
    expect(updatedUser.role).toBe("INSTRUCTOR");
    expect(updatedUser.aiDailyLimit).toBe(120);

    // Açık seti moderasyonla PRIVATE yapma
    const pubSet = await createStudySetForUser(
      {
        title: "Açık Test Seti",
        description: "",
        visibility: "PUBLIC",
        cards: [{ term: "T1", definition: "D1", hint: "" }],
      },
      student,
    );

    await moderatePublicResourceByAdmin(
      {
        resourceType: "SET",
        resourceId: pubSet.id,
        reason: "Test moderasyon denetimi",
      },
      adminActor,
    );

    const checkSet = await db.studySet.findUnique({ where: { id: pubSet.id } });
    expect(checkSet?.visibility).toBe("PRIVATE");
    expect(checkSet?.shareToken).toBeNull();

    const dashboard = await getAdminDashboardData(adminActor);
    expect(dashboard.auditLogs.some((l) => l.action === "ADMIN_MODERATE_CONTENT")).toBe(true);

    await db.user.deleteMany({
      where: { id: { in: [student.id, instructor.id, adminActor.id] } },
    });
  });

  it("KVKK JSON veri dışa aktarımı passwordHash sızdırmaz ve onaylı hesap silme tüm verileri temizler", async () => {
    const tag = `${Date.now()}-kvkk`;
    const user = await registerUser({
      name: "KVKK Test Kullanıcı",
      email: `faz8-kvkk-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    await updateUserProfile({ name: "KVKK Güncel İsim" }, user);
    await createStudySetForUser(
      {
        title: "KVKK Kartlarım",
        description: "Veri taşınabilirliği",
        visibility: "PRIVATE",
        cards: [{ term: "KVKK", definition: "6698 Sayılı Kanun", hint: "" }],
      },
      user,
    );

    const exported = await exportUserKvkkData(user);
    expect(exported.profile.name).toBe("KVKK Güncel İsim");
    expect("passwordHash" in exported.profile).toBe(false);
    expect(JSON.stringify(exported)).not.toContain("passwordHash");
    expect(exported.studySets).toHaveLength(1);

    // Yanlış onay metni reddedilir (400)
    await expect(deleteUserAccountKvkk({ confirmationText: "SIL" }, user)).rejects.toMatchObject({
      statusCode: 400,
    });

    // Doğru onay metniyle kalıcı silme
    const del = await deleteUserAccountKvkk({ confirmationText: "HESABIMI SIL" }, user);
    expect(del.deletedUserId).toBe(user.id);

    const remainingUser = await db.user.findUnique({ where: { id: user.id } });
    expect(remainingUser).toBeNull();

    const remainingSets = await db.studySet.count({ where: { ownerId: user.id } });
    expect(remainingSets).toBe(0);
  });
});
