import { canCreateClass, directoryEntry } from "@/server/auth/class-policy";
import crypto from "node:crypto";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertClassOwnership,
  assertFolderOwnership,
  requireAuth,
} from "@/server/auth/guards";
import {
  createClassGroupSchema,
  createFolderSchema,
  idOnlySchema,
  libraryFilterSchema,
  toggleFolderPinSchema,
  updateFolderSchema,
} from "@/features/library/schemas";

function generateInviteCode(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

export async function createFolderForUser(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = createFolderSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz klasör verisi.",
    );
  }

  return db.folder.create({
    data: {
      ownerId: actor.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      isPinned: parsed.data.isPinned,
    },
    select: {
      id: true,
      name: true,
      description: true,
      isPinned: true,
      updatedAt: true,
    },
  });
}

export async function updateFolderForUser(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = updateFolderSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz klasör verisi.",
    );
  }

  await assertFolderOwnership(parsed.data.id, actor);

  return db.folder.update({
    where: { id: parsed.data.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
    },
    select: {
      id: true,
      name: true,
      description: true,
      isPinned: true,
    },
  });
}

export async function toggleFolderPinForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = toggleFolderPinSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sabitleme isteği.");
  }

  await assertFolderOwnership(parsed.data.id, actor);

  return db.folder.update({
    where: { id: parsed.data.id },
    data: { isPinned: parsed.data.isPinned },
    select: { id: true, isPinned: true, name: true },
  });
}

export async function deleteFolderForUser(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = idOnlySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz klasör kimliği.");
  }

  await assertFolderOwnership(parsed.data.id, actor);
  await db.folder.delete({ where: { id: parsed.data.id } });
  return { deletedId: parsed.data.id };
}

export async function createClassGroupForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = createClassGroupSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz sınıf verisi.",
    );
  }

  if (!parsed.data.isStudyGroup && !canCreateClass(actor))
    throw new AppError(
      403,
      "FORBIDDEN",
      "Ders sınıfını yalnızca eğitmen veya yönetici oluşturabilir.",
    );
  const inviteCode = generateInviteCode();
  return db.$transaction(async (tx) => {
    const group = await tx.classGroup.create({
      data: {
        ownerId: actor.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
        inviteCode,
        isStudyGroup: parsed.data.isStudyGroup,
      },
      select: {
        id: true,
        name: true,
        description: true,
        inviteCode: true,
        isStudyGroup: true,
        createdAt: true,
      },
    });

    await tx.classMember.create({
      data: {
        classId: group.id,
        userId: actor.id,
        role: "OWNER",
      },
    });

    return group;
  });
}

export async function deleteClassGroupForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = idOnlySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sınıf kimliği.");
  }

  await assertClassOwnership(parsed.data.id, actor);
  await db.classGroup.delete({ where: { id: parsed.data.id } });
  return { deletedId: parsed.data.id };
}

export async function getSidebarPinnedFolders(actor: AuthenticatedActor | null) {
  if (!actor) return [];
  return db.folder.findMany({
    where: { ownerId: actor.id, isPinned: true },
    orderBy: { updatedAt: "desc" },
    take: 12,
    select: { id: true, name: true },
  });
}

export async function getLibraryViewData(rawFilter: unknown, actor: AuthenticatedActor | null) {
  const filter = libraryFilterSchema.parse(rawFilter ?? {});
  const search = filter.q;

  const setWhere = actor
    ? {
        AND: [
          filter.folderId ? { folderId: filter.folderId } : {},
          search
            ? {
                OR: [{ title: { contains: search } }, { description: { contains: search } }],
              }
            : {},
          {
            OR: [
              { ownerId: actor.id },
              { visibility: "PUBLIC" },
              {
                visibility: "CLASS_ONLY",
                classGroup: { members: { some: { userId: actor.id } } },
              },
            ],
          },
        ],
      }
    : {
        visibility: "PUBLIC",
        ...(search ? { title: { contains: search } } : {}),
      };

  const orderBy =
    filter.sort === "alpha"
      ? ({ title: "asc" } as const)
      : filter.sort === "cards"
        ? ({ cards: { _count: "desc" } } as const)
        : ({ updatedAt: "desc" } as const);

  const [sets, folders, classes, notebooks, testAttempts, gameScores, studioArtifacts] =
    await Promise.all([
      db.studySet.findMany({
        where: setWhere,
        orderBy,
        take: filter.take,
        select: {
          id: true,
          ownerId: true,
          title: true,
          description: true,
          visibility: true,
          updatedAt: true,
          owner: { select: { name: true } },
          folder: { select: { id: true, name: true } },
          _count: { select: { cards: true } },
        },
      }),
      actor
        ? db.folder.findMany({
            where: {
              ownerId: actor.id,
              ...(search ? { name: { contains: search } } : {}),
            },
            orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
            take: 30,
            select: {
              id: true,
              name: true,
              description: true,
              isPinned: true,
              updatedAt: true,
              _count: { select: { studySets: true, notebooks: true } },
            },
          })
        : Promise.resolve([]),
      actor
        ? db.classGroup.findMany({
            where: {
              OR: [{ ownerId: actor.id }, { members: { some: { userId: actor.id } } }],
              ...(search ? { name: { contains: search } } : {}),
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
              _count: { select: { members: true, studySets: true } },
            },
          })
        : Promise.resolve([]),
      actor
        ? db.notebook.findMany({
            where: {
              OR: [
                { ownerId: actor.id },
                {
                  visibility: "CLASS_ONLY",
                  classGroup: { members: { some: { userId: actor.id } } },
                },
              ],
              ...(search ? { title: { contains: search } } : {}),
            },
            orderBy: { updatedAt: "desc" },
            take: 20,
            select: {
              id: true,
              title: true,
              description: true,
              updatedAt: true,
              _count: { select: { sources: true } },
            },
          })
        : Promise.resolve([]),
      actor
        ? db.testAttempt.findMany({
            where: { userId: actor.id },
            orderBy: { createdAt: "desc" },
            take: 25,
            select: {
              id: true,
              setId: true,
              totalQuestions: true,
              correctCount: true,
              dontKnowCount: true,
              scorePercent: true,
              createdAt: true,
              studySet: { select: { title: true } },
            },
          })
        : Promise.resolve([]),
      actor
        ? db.gameScore.findMany({
            where: { userId: actor.id },
            orderBy: { createdAt: "desc" },
            take: 15,
            select: {
              id: true,
              setId: true,
              mode: true,
              score: true,
              durationMs: true,
              createdAt: true,
              studySet: { select: { title: true } },
            },
          })
        : Promise.resolve([]),
      actor
        ? db.studioArtifact.findMany({
            where: { userId: actor.id, artifactType: { notIn: ["PRACTICE", "RUBRIC"] } },
            orderBy: { createdAt: "desc" },
            take: 15,
            select: {
              id: true,
              notebookId: true,
              artifactType: true,
              title: true,
              linkedSetId: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
    ]);

  const activities = [
    ...testAttempts.map((t) => ({
      id: `test-${t.id}`,
      kind: "TEST" as const,
      title: `${t.studySet.title} — Deneme Sınavı`,
      subtitle: `${t.correctCount} / ${t.totalQuestions} doğru (${t.dontKnowCount} boş)`,
      badge: `%${t.scorePercent}`,
      href: `/sets/${t.setId}/test`,
      createdAt: t.createdAt,
    })),
    ...gameScores.map((g) => ({
      id: `game-${g.id}`,
      kind: "GAME" as const,
      title: `${g.studySet.title} — ${g.mode} Oyunu`,
      subtitle: `Süre: ${(g.durationMs / 1000).toFixed(1)} sn`,
      badge: `${g.score} Puan`,
      href: `/sets/${g.setId}/${g.mode.toLowerCase()}`,
      createdAt: g.createdAt,
    })),
    ...studioArtifacts.map((a) => ({
      id: `studio-${a.id}`,
      kind: "STUDIO" as const,
      title: a.title,
      subtitle: `AI Studio Üretimi (${a.artifactType})`,
      badge: "Studio",
      href: a.linkedSetId ? `/sets/${a.linkedSetId}` : `/notebooks/${a.notebookId}`,
      createdAt: a.createdAt,
    })),
  ]
    .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())
    .slice(0, 25);

  return {
    filter,
    sets,
    folders,
    classes: actor ? classes.map((c) => directoryEntry(actor, c)) : [],
    notebooks,
    testAttempts,
    activities,
  };
}
