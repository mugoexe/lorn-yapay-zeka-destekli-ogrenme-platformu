import crypto from "node:crypto";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertMaterialAccess,
  assertNotebookReadAccess,
  assertNotebookWriteAccess,
  assertSetReadAccess,
  assertSetWriteAccess,
  requireAuth,
} from "@/server/auth/guards";
import { cloneSharedResourceSchema, enableShareLinkSchema } from "@/features/social/schemas";
import { createNotificationForUsers } from "@/features/social/notifications-service";

function generateCryptographicShareToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

export async function enableResourceShareLink(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = enableShareLinkSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz paylaşım bağlantısı isteği.");
  }

  const { resourceType, resourceId, visibility } = parsed.data;

  if (resourceType === "SET") {
    await assertSetWriteAccess(resourceId, actor);
    const existing = await db.studySet.findUnique({
      where: { id: resourceId },
      select: { shareToken: true, classId: true },
    });
    if (visibility === "CLASS_ONLY" && !existing?.classId) {
      throw new AppError(
        400,
        "CLASS_REQUIRED",
        "Sınıf içi paylaşım için set önce bir sınıfa atanmalıdır; aksi halde 'Herkese Açık' seçin.",
      );
    }
    if (existing?.classId) await assertMaterialAccess(existing.classId, actor);
    const shareToken = existing?.shareToken ?? generateCryptographicShareToken();
    await db.studySet.update({
      where: { id: resourceId },
      data: { shareToken, visibility },
    });
    return { shareToken, sharePath: `/share/${shareToken}`, visibility };
  }

  await assertNotebookWriteAccess(resourceId, actor);
  const existing = await db.notebook.findUnique({
    where: { id: resourceId },
    select: { shareToken: true, classId: true },
  });
  if (visibility === "CLASS_ONLY" && !existing?.classId) {
    throw new AppError(
      400,
      "CLASS_REQUIRED",
      "Sınıf içi paylaşım için not defteri önce bir sınıfa atanmalıdır; aksi halde 'Herkese Açık' seçin.",
    );
  }
  if (existing?.classId) await assertMaterialAccess(existing.classId, actor);
  const shareToken = existing?.shareToken ?? generateCryptographicShareToken();
  await db.notebook.update({
    where: { id: resourceId },
    data: { shareToken, visibility },
  });
  return { shareToken, sharePath: `/share/${shareToken}`, visibility };
}

export type SharedResourcePreview =
  | {
      resourceType: "SET";
      shareToken: string;
      id: string;
      ownerId: string;
      ownerName: string;
      title: string;
      description: string | null;
      visibility: string;
      cards: Array<{ id: string; term: string; definition: string; hint: string | null }>;
    }
  | {
      resourceType: "NOTEBOOK";
      shareToken: string;
      id: string;
      ownerId: string;
      ownerName: string;
      title: string;
      description: string | null;
      visibility: string;
      sources: Array<{ id: string; title: string; sourceType: string; pageCount: number }>;
      notes: Array<{ id: string; role: string; content: string }>;
    };

export async function getSharedResourceByToken(
  rawToken: string,
  actor: AuthenticatedActor | null,
): Promise<SharedResourcePreview> {
  const token = rawToken.trim();
  if (token.length < 16 || token.length > 128) {
    throw new AppError(404, "NOT_FOUND", "Paylaşım bağlantısı bulunamadı.");
  }

  const sharedSet = await db.studySet.findUnique({
    where: { shareToken: token },
    select: {
      id: true,
      ownerId: true,
      title: true,
      description: true,
      visibility: true,
      owner: { select: { name: true } },
      cards: {
        orderBy: { position: "asc" },
        take: 100,
        select: { id: true, term: true, definition: true, hint: true },
      },
    },
  });

  if (sharedSet) {
    if (sharedSet.visibility === "PRIVATE") {
      throw new AppError(403, "FORBIDDEN", "Bu materyalin paylaşımı kapatılmış.");
    }
    await assertSetReadAccess(sharedSet.id, actor);
    return {
      resourceType: "SET",
      shareToken: token,
      id: sharedSet.id,
      ownerId: sharedSet.ownerId,
      ownerName: sharedSet.owner.name,
      title: sharedSet.title,
      description: sharedSet.description,
      visibility: sharedSet.visibility,
      cards: sharedSet.cards,
    };
  }

  const sharedNotebook = await db.notebook.findUnique({
    where: { shareToken: token },
    select: {
      id: true,
      ownerId: true,
      title: true,
      description: true,
      visibility: true,
      owner: { select: { name: true } },
      sources: {
        orderBy: { createdAt: "asc" },
        take: 30,
        select: { id: true, title: true, sourceType: true, pageCount: true },
      },
      messages: {
        where: { role: "SUMMARY", isSavedNote: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, role: true, content: true, actorId: true },
      },
    },
  });

  if (sharedNotebook) {
    if (sharedNotebook.visibility === "PRIVATE") {
      throw new AppError(403, "FORBIDDEN", "Bu kaynak defterinin paylaşımı kapatılmış.");
    }
    await assertNotebookReadAccess(sharedNotebook.id, actor);
    return {
      resourceType: "NOTEBOOK",
      shareToken: token,
      id: sharedNotebook.id,
      ownerId: sharedNotebook.ownerId,
      ownerName: sharedNotebook.owner.name,
      title: sharedNotebook.title,
      description: sharedNotebook.description,
      visibility: sharedNotebook.visibility,
      sources: sharedNotebook.sources,
      notes: sharedNotebook.messages
        .filter((m) => m.actorId === sharedNotebook.ownerId)
        .map(({ id, role, content }) => ({ id, role, content })),
    };
  }

  throw new AppError(404, "NOT_FOUND", "Paylaşım bağlantısı geçersiz veya süresi dolmuş.");
}

export async function cloneSharedResourceToLibrary(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = cloneSharedResourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz paylaşım bağlantısı.");
  }

  const preview = await getSharedResourceByToken(parsed.data.shareToken, actor);

  if (preview.resourceType === "SET") {
    const fullCards = await db.flashcard.findMany({
      where: { setId: preview.id },
      orderBy: { position: "asc" },
      select: {
        position: true,
        term: true,
        definition: true,
        hint: true,
        sourcePageRef: true,
      },
    });

    const clonedSet = await db.$transaction(async (tx) => {
      const created = await tx.studySet.create({
        data: {
          ownerId: actor.id,
          title: `${preview.title} (Kopya)`.slice(0, 140),
          description: preview.description,
          visibility: "PRIVATE",
        },
        select: { id: true, title: true },
      });

      if (fullCards.length > 0) {
        await tx.flashcard.createMany({
          data: fullCards.map((c, index) => ({
            setId: created.id,
            position: index,
            term: c.term,
            definition: c.definition,
            hint: c.hint,
            sourcePageRef: c.sourcePageRef,
          })),
        });
      }
      return created;
    });

    if (preview.ownerId !== actor.id) {
      await createNotificationForUsers([preview.ownerId], {
        title: "Bilgi Kartı Setiniz Kopyalandı",
        body: `${actor.name}, "${preview.title}" setinizi kendi kütüphanesine kopyaladı.`,
        linkUrl: `/sets/${preview.id}`,
      });
    }

    return {
      resourceType: "SET" as const,
      clonedId: clonedSet.id,
      redirectUrl: `/sets/${clonedSet.id}`,
      title: clonedSet.title,
    };
  }

  const origSources = await db.notebookSource.findMany({
    where: { notebookId: preview.id },
    orderBy: { createdAt: "asc" },
    include: {
      chunks: {
        orderBy: { chunkIndex: "asc" },
      },
    },
  });

  const clonedNotebook = await db.$transaction(async (tx) => {
    const created = await tx.notebook.create({
      data: {
        ownerId: actor.id,
        title: `${preview.title} (Kopya)`.slice(0, 140),
        description: preview.description,
        visibility: "PRIVATE",
      },
      select: { id: true, title: true },
    });

    for (const src of origSources) {
      const newSource = await tx.notebookSource.create({
        data: {
          notebookId: created.id,
          title: src.title,
          sourceType: src.sourceType,
          storagePath: null,
          mimeType: src.mimeType,
          byteSize: src.byteSize,
          pageCount: src.pageCount,
          contentHash: src.contentHash,
          isSelected: src.isSelected,
          status: src.status,
        },
        select: { id: true },
      });

      if (src.chunks.length > 0) {
        await tx.sourceChunk.createMany({
          data: src.chunks.map((ch) => ({
            sourceId: newSource.id,
            notebookId: created.id,
            chunkIndex: ch.chunkIndex,
            pageNumber: ch.pageNumber,
            content: ch.content,
            embeddingJson: ch.embeddingJson,
          })),
        });
      }
    }

    if (preview.notes.length > 0) {
      await tx.notebookMessage.createMany({
        data: preview.notes.map((n) => ({
          notebookId: created.id,
          role: n.role,
          content: n.content,
          isSavedNote: true,
        })),
      });
    }

    return created;
  });

  if (preview.ownerId !== actor.id) {
    await createNotificationForUsers([preview.ownerId], {
      title: "AI Kaynak Defteriniz Kopyalandı",
      body: `${actor.name}, "${preview.title}" kaynak defterinizi kendi kütüphanesine kopyaladı.`,
      linkUrl: `/notebooks/${preview.id}`,
    });
  }

  return {
    resourceType: "NOTEBOOK" as const,
    clonedId: clonedNotebook.id,
    redirectUrl: `/notebooks/${clonedNotebook.id}`,
    title: clonedNotebook.title,
  };
}
