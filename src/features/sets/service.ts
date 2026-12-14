import crypto from "node:crypto";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertClassOwnership,
  assertFolderOwnership,
  assertSetReadAccess,
  assertSetWriteAccess,
  requireAuth,
} from "@/server/auth/guards";
import { idOnlySchema, upsertStudySetSchema } from "@/features/library/schemas";

export async function createStudySetForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = upsertStudySetSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz bilgi kartı seti verisi.",
    );
  }

  const data = parsed.data;
  if (data.folderId) {
    await assertFolderOwnership(data.folderId, actor);
  }
  if (data.classId) {
    await assertClassOwnership(data.classId, actor);
  }

  const shareToken = data.visibility !== "PRIVATE" ? crypto.randomBytes(12).toString("hex") : null;

  return db.$transaction(async (tx) => {
    const createdSet = await tx.studySet.create({
      data: {
        ownerId: actor.id,
        title: data.title,
        description: data.description || null,
        visibility: data.visibility,
        folderId: data.folderId ?? null,
        classId: data.classId ?? null,
        shareToken,
      },
      select: { id: true, title: true, visibility: true },
    });

    await tx.flashcard.createMany({
      data: data.cards.map((card, index) => ({
        setId: createdSet.id,
        position: index,
        term: card.term,
        definition: card.definition,
        hint: card.hint || null,
      })),
    });

    return createdSet;
  });
}

export async function updateStudySetForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = upsertStudySetSchema.safeParse(rawInput);
  if (!parsed.success || !parsed.data.id) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error?.issues[0]?.message ?? "Güncellenecek set kimliği eksik.",
    );
  }

  const data = parsed.data;
  const setId = data.id!;
  await assertSetWriteAccess(setId, actor);

  if (data.folderId) {
    await assertFolderOwnership(data.folderId, actor);
  }
  if (data.classId) {
    await assertClassOwnership(data.classId, actor);
  }

  return db.$transaction(async (tx) => {
    const updatedSet = await tx.studySet.update({
      where: { id: setId },
      data: {
        title: data.title,
        description: data.description || null,
        visibility: data.visibility,
        folderId: data.folderId ?? null,
        classId: data.classId ?? null,
      },
      select: { id: true, title: true, visibility: true },
    });

    await tx.flashcard.deleteMany({ where: { setId } });
    await tx.flashcard.createMany({
      data: data.cards.map((card, index) => ({
        setId,
        position: index,
        term: card.term,
        definition: card.definition,
        hint: card.hint || null,
      })),
    });

    return updatedSet;
  });
}

export async function deleteStudySetForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = idOnlySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz set kimliği.");
  }

  await assertSetWriteAccess(parsed.data.id, actor);
  await db.studySet.delete({ where: { id: parsed.data.id } });
  return { deletedId: parsed.data.id };
}

export async function getStudySetDetailForActor(
  setId: string,
  actor: AuthenticatedActor | null,
) {
  await assertSetReadAccess(setId, actor);

  const studySet = await db.studySet.findUnique({
    where: { id: setId },
    select: {
      id: true,
      ownerId: true,
      title: true,
      description: true,
      visibility: true,
      folderId: true,
      classId: true,
      updatedAt: true,
      owner: { select: { name: true } },
      folder: { select: { id: true, name: true } },
      classGroup: { select: { id: true, name: true } },
      cards: {
        orderBy: { position: "asc" },
        take: 300,
        select: {
          id: true,
          position: true,
          term: true,
          definition: true,
          hint: true,
        },
      },
    },
  });

  if (!studySet) {
    throw new AppError(404, "NOT_FOUND", "Bilgi kartı seti bulunamadı.");
  }

  return studySet;
}

