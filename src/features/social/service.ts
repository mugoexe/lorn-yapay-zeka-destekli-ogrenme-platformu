import { canManageGroup, canAssign, directoryEntry } from "@/server/auth/class-policy";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertNotebookWriteAccess,
  assertSetWriteAccess,
  requireAuth,
} from "@/server/auth/guards";
import {
  assignResourceToClassSchema,
  classIdSchema,
  joinClassByCodeSchema,
} from "@/features/social/schemas";
import { createNotificationForUsers } from "@/features/social/notifications-service";

export async function listClassesOrGroupsForUser(
  isStudyGroup: boolean,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);

  const items = await db.classGroup.findMany({
    where: {
      isStudyGroup,
      OR: [{ ownerId: actor.id }, { members: { some: { userId: actor.id } } }],
    },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: {
      id: true,
      ownerId: true,
      name: true,
      description: true,
      inviteCode: true,
      isStudyGroup: true,
      createdAt: true,
      owner: { select: { name: true, role: true } },
      _count: { select: { members: true, studySets: true, notebooks: true } },
    },
  });

  return items.map((group) => directoryEntry(actor, group));
}

export async function joinClassByInviteCode(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = joinClassByCodeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz davet kodu.",
    );
  }

  const normalizedCode = parsed.data.inviteCode.toUpperCase();
  const group = await db.classGroup.findUnique({
    where: { inviteCode: normalizedCode },
    select: {
      id: true,
      ownerId: true,
      name: true,
      isStudyGroup: true,
    },
  });

  if (!group) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "Bu davet koduna ait sınıf veya çalışma grubu bulunamadı.",
    );
  }

  const existing = await db.classMember.findUnique({
    where: { classId_userId: { classId: group.id, userId: actor.id } },
    select: { id: true },
  });

  if (existing) {
    return {
      classId: group.id,
      name: group.name,
      isStudyGroup: group.isStudyGroup,
      alreadyMember: true,
    };
  }

  await db.classMember.create({
    data: {
      classId: group.id,
      userId: actor.id,
      role: "MEMBER",
    },
  });

  if (group.ownerId !== actor.id) {
    await createNotificationForUsers([group.ownerId], {
      title: group.isStudyGroup ? "Gruba Yeni Üye Katıldı" : "Sınıfa Yeni Öğrenci Katıldı",
      body: `${actor.name}, "${group.name}" alanına davet koduyla katıldı.`,
      linkUrl: `/classes/${group.id}`,
    });
  }

  return {
    classId: group.id,
    name: group.name,
    isStudyGroup: group.isStudyGroup,
    alreadyMember: false,
  };
}

export async function leaveClassGroup(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = classIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sınıf kimliği.");
  }

  const group = await db.classGroup.findUnique({
    where: { id: parsed.data.classId },
    select: { id: true, ownerId: true, name: true },
  });

  if (!group) {
    throw new AppError(404, "NOT_FOUND", "Sınıf veya çalışma grubu bulunamadı.");
  }

  if (group.ownerId === actor.id) {
    throw new AppError(
      400,
      "OWNER_CANNOT_LEAVE",
      "Kurucusu olduğunuz sınıftan ayrılamazsınız; bunun yerine sınıfı silebilirsiniz.",
    );
  }

  const removed = await db.classMember.deleteMany({
    where: { classId: group.id, userId: actor.id },
  });

  if (!removed.count) throw new AppError(403, "FORBIDDEN", "Bu alana üye değilsiniz.");
  return { leftClassId: group.id };
}

export async function getClassDetailForUser(classId: string, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);

  const group = await db.classGroup.findUnique({
    where: { id: classId },
    select: {
      id: true,
      ownerId: true,
      name: true,
      description: true,
      inviteCode: true,
      isStudyGroup: true,
      createdAt: true,
      owner: { select: { name: true, role: true } },
    },
  });

  if (!group) {
    throw new AppError(404, "NOT_FOUND", "Sınıf veya çalışma grubu bulunamadı.");
  }

  const membership = await db.classMember.findUnique({
    where: { classId_userId: { classId: group.id, userId: actor.id } },
    select: { id: true, role: true },
  });

  if (!membership && group.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Bu sınıfın içeriklerini görüntüleme yetkiniz yok.");
  }

  const manage = canManageGroup(actor, group);
  const assign = canAssign(actor, group, Boolean(membership));
  const shared = { classId: group.id, visibility: { in: ["CLASS_ONLY", "PUBLIC"] } };
  const [members, studySets, notebooks, mySets, myNotebooks] = await Promise.all([
    db.classMember.findMany({
      where: { classId: group.id },
      orderBy: { joinedAt: "asc" },
      take: 30,
      select: {
        id: true,
        role: true,
        joinedAt: true,
        user: { select: { id: true, name: true, role: true } },
      },
    }),
    db.studySet.findMany({
      where: shared,
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        description: true,
        visibility: true,
        updatedAt: true,
        owner: { select: { name: true } },
        _count: { select: { cards: true } },
      },
    }),
    db.notebook.findMany({
      where: shared,
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        description: true,
        visibility: true,
        updatedAt: true,
        owner: { select: { name: true } },
        _count: { select: { sources: true } },
      },
    }),
    !assign
      ? []
      : db.studySet.findMany({
          where: { ownerId: actor.id },
          orderBy: { updatedAt: "desc" },
          take: 30,
          select: { id: true, title: true, classId: true },
        }),
    !assign
      ? []
      : db.notebook.findMany({
          where: { ownerId: actor.id },
          orderBy: { updatedAt: "desc" },
          take: 30,
          select: { id: true, title: true, classId: true },
        }),
  ]);

  return {
    group: directoryEntry(actor, group),
    isOwner: manage,
    canAssign: assign,
    canLeave: group.ownerId !== actor.id && !!membership,
    members,
    studySets,
    notebooks,
    assignableSets: mySets,
    assignableNotebooks: myNotebooks,
  };
}

export async function assignResourceToClass(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = assignResourceToClassSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz materyal atama verisi.");
  }

  const { classId, resourceType, resourceId } = parsed.data;

  const group = await db.classGroup.findUnique({
    where: { id: classId },
    select: {
      id: true,
      ownerId: true,
      name: true,
      isStudyGroup: true,
      members: { select: { userId: true } },
    },
  });

  if (!group) {
    throw new AppError(404, "NOT_FOUND", "Sınıf bulunamadı.");
  }

  if (
    !canAssign(
      actor,
      group,
      group.members.some((m) => m.userId === actor.id),
    )
  ) {
    throw new AppError(403, "FORBIDDEN", "Bu alana materyal atama yetkiniz yok.");
  }

  let resourceTitle = "";
  let linkUrl = `/classes/${group.id}`;

  if (resourceType === "SET") {
    const owned = await assertSetWriteAccess(resourceId, actor);
    const current = await db.studySet.findUnique({
      where: { id: owned.id },
      select: { visibility: true },
    });
    const nextVis = current?.visibility === "PUBLIC" ? "PUBLIC" : "CLASS_ONLY";
    await db.studySet.update({
      where: { id: owned.id },
      data: { classId: group.id, visibility: nextVis },
    });
    resourceTitle = owned.title;
    linkUrl = `/sets/${owned.id}`;
  } else {
    const owned = await assertNotebookWriteAccess(resourceId, actor);
    const current = await db.notebook.findUnique({
      where: { id: owned.id },
      select: { visibility: true },
    });
    const nextVis = current?.visibility === "PUBLIC" ? "PUBLIC" : "CLASS_ONLY";
    await db.notebook.update({
      where: { id: owned.id },
      data: { classId: group.id, visibility: nextVis },
    });
    resourceTitle = owned.title;
    linkUrl = `/notebooks/${owned.id}`;
  }

  const recipientIds = group.members.map((m) => m.userId).filter((uid) => uid !== actor.id);

  await createNotificationForUsers(recipientIds, {
    title: `"${group.name}" Sınıfına Yeni Materyal Eklendi`,
    body: `${actor.name}, "${resourceTitle}" ${resourceType === "SET" ? "bilgi kartı setini" : "AI not defterini"} paylaştı.`,
    linkUrl,
  });

  return { classId: group.id, resourceType, resourceId, resourceTitle };
}
