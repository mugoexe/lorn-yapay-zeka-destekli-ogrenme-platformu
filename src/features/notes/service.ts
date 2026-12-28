import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertFolderOwnership,
  assertNotebookReadAccess,
  assertSetReadAccess,
  requireAuth,
} from "@/server/auth/guards";
import { createStudySetForUser } from "@/features/sets/service";
import { betweenOrderKeys, generateSequentialOrderKeys } from "./lexorank";
import { deleteUserNoteImageIfExists } from "./media-storage";
import {
  extractFlashcardCandidatesFromBlocks,
  parseMarkdownToBlockDrafts,
  serializeBlocksToMarkdown,
  type FlashcardCandidate,
} from "./markdown-bridge";
import {
  createNotePageSchema,
  createStudySetFromNoteSchema,
  deleteNoteBlockSchema,
  deleteNotePageSchema,
  importMarkdownNoteSchema,
  insertNoteBlockSchema,
  moveNoteBlockSchema,
  noteBlockPropsSchema,
  sendNotebookEntryToNotesSchema,
  updateNoteBlockSchema,
  updateNotePageMetaSchema,
  type NoteBlockProps,
  type NoteBlockType,
  type NoteCoverColor,
} from "./schemas";

const MAX_PAGE_TREE_DEPTH = 32;

export interface NotePageTreeItem {
  id: string;
  parentId: string | null;
  title: string;
  icon: string;
  isPinned: boolean;
  orderKey: string;
  updatedAt: string;
  notebookId: string | null;
}

export interface EmbeddedSetSummary {
  id: string;
  title: string;
  cardCount: number;
  sampleCards: Array<{
    id: string;
    term: string;
    definition: string;
    hint: string | null;
  }>;
}

export interface NoteBlockItem {
  id: string;
  pageId: string;
  type: NoteBlockType;
  content: string;
  props: NoteBlockProps;
  orderKey: string;
  linkedSetId: string | null;
  embeddedSet?: EmbeddedSetSummary | null;
  updatedAt: string;
}

export interface NoteBacklinkItem {
  pageId: string;
  title: string;
  icon: string;
  excerpt: string;
}

export interface NotePageDetail {
  editorId: string;
  id: string;
  ownerId: string;
  parentId: string | null;
  folderId: string | null;
  notebookId: string | null;
  notebookTitle: string | null;
  title: string;
  icon: string;
  coverColor: NoteCoverColor | null;
  isPinned: boolean;
  orderKey: string;
  updatedAt: string;
  childPageCount: number;
  breadcrumbs: Array<{ id: string; title: string; icon: string }>;
  backlinks: NoteBacklinkItem[];
  blocks: NoteBlockItem[];
  flashcardCandidates: FlashcardCandidate[];
}

function safeParseBlockProps(raw: string | null | undefined): NoteBlockProps {
  if (!raw) return {};
  try {
    const parsed = noteBlockPropsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export async function assertNotePageOwnership(
  pageId: string,
  actor: AuthenticatedActor,
) {
  const page = await db.notePage.findUnique({
    where: { id: pageId },
    select: {
      id: true,
      ownerId: true,
      parentId: true,
      notebookId: true,
      title: true,
      icon: true,
      isArchived: true,
    },
  });
  if (!page || page.isArchived) {
    throw new AppError(404, "NOT_FOUND", "Not sayfası bulunamadı.");
  }
  if (page.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Bu not sayfasına erişim veya düzenleme yetkiniz yok.",
    );
  }
  return page;
}

/**
 * Tek sorguda (N+1 olmadan) hem döngü (cycle) hem de maksimum derinlik (32) sınırını doğrular.
 */
async function assertValidParentAndDepth(
  pageId: string | null,
  candidateParentId: string,
  ownerId: string,
) {
  if (pageId && pageId === candidateParentId) {
    throw new AppError(
      400,
      "CYCLE_ERROR",
      "Bir sayfa kendisinin alt sayfası yapılamaz.",
    );
  }

  const allPages = await db.notePage.findMany({
    where: { ownerId, isArchived: false },
    select: { id: true, parentId: true },
  });
  const byId = new Map(allPages.map((p) => [p.id, p]));

  if (!byId.has(candidateParentId)) {
    throw new AppError(400, "INVALID_PARENT", "Geçersiz üst sayfa seçimi.");
  }

  // Eğer mevcut bir sayfa taşınıyorsa kendi alt ağacının en derin dalını da hesaba kat
  let subtreeDepth = 0;
  if (pageId) {
    const childrenMap = new Map<string, string[]>();
    for (const p of allPages) {
      if (!p.parentId) continue;
      const arr = childrenMap.get(p.parentId) ?? [];
      arr.push(p.id);
      childrenMap.set(p.parentId, arr);
    }
    const stack: Array<{ id: string; d: number }> = [{ id: pageId, d: 0 }];
    const seenSub = new Set<string>();
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (seenSub.has(cur.id)) continue;
      seenSub.add(cur.id);
      if (cur.d > subtreeDepth) subtreeDepth = cur.d;
      for (const cid of childrenMap.get(cur.id) ?? []) {
        stack.push({ id: cid, d: cur.d + 1 });
      }
    }
  }

  const visited = new Set<string>();
  let cursorId: string | null = candidateParentId;
  let ancestorHops = 0;

  while (cursorId !== null) {
    if (visited.has(cursorId)) {
      throw new AppError(400, "CYCLE_ERROR", "Sayfa hiyerarşisinde döngü tespit edildi.");
    }
    visited.add(cursorId);

    const node = byId.get(cursorId);
    if (!node) {
      throw new AppError(400, "INVALID_PARENT", "Geçersiz üst sayfa zinciri.");
    }
    if (pageId && (node.id === pageId || node.parentId === pageId)) {
      throw new AppError(
        400,
        "CYCLE_ERROR",
        "Bir sayfa kendi alt sayfasının altına taşınamaz.",
      );
    }

    ancestorHops += 1;
    if (ancestorHops + subtreeDepth >= MAX_PAGE_TREE_DEPTH) {
      throw new AppError(
        400,
        "MAX_DEPTH_EXCEEDED",
        `Maksimum alt sayfa derinliği (${MAX_PAGE_TREE_DEPTH}) aşıldı.`,
      );
    }
    cursorId = node.parentId;
  }
}

/**
 * Eşzamanlı eklemeler sonucunda aynı veya çakışan orderKey oluşmuşsa
 * sayfadaki blokların sıra anahtarlarını tek transaction içinde kendi kendine onarır.
 */
async function rebalancePageBlockOrderKeys(pageId: string): Promise<Map<string, string>> {
  const blocks = await db.noteBlock.findMany({
    where: { pageId },
    orderBy: [{ orderKey: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const freshKeys = generateSequentialOrderKeys(blocks.length, null, null);
  const updatedMap = new Map<string, string>();

  await db.$transaction(
    blocks.map((b, idx) => {
      const k = freshKeys[idx]!;
      updatedMap.set(b.id, k);
      return db.noteBlock.update({
        where: { id: b.id },
        data: { orderKey: k },
        select: { id: true },
      });
    }),
  );

  return updatedMap;
}

export async function listUserNotePages(
  actorOverride?: AuthenticatedActor,
): Promise<NotePageTreeItem[]> {
  const actor = await requireAuth(actorOverride);
  const pages = await db.notePage.findMany({
    where: { ownerId: actor.id, isArchived: false },
    orderBy: [{ orderKey: "asc" }, { createdAt: "asc" }],
    take: 300,
    select: {
      id: true,
      parentId: true,
      title: true,
      icon: true,
      isPinned: true,
      orderKey: true,
      updatedAt: true,
      notebookId: true,
    },
  });

  return pages.map((p) => ({
    ...p,
    updatedAt: p.updatedAt.toISOString(),
  }));
}

export async function getNotePageDetailForUser(
  rawPageId: string,
  actorOverride?: AuthenticatedActor,
): Promise<NotePageDetail> {
  const actor = await requireAuth(actorOverride);
  const idCheck = deleteNotePageSchema.safeParse({ pageId: rawPageId });
  if (!idCheck.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sayfa kimliği.");
  }

  const base = await assertNotePageOwnership(idCheck.data.pageId, actor);

  const [page, allOwnerPages, userMemberships] = await Promise.all([
    db.notePage.findUnique({
      where: { id: base.id },
      select: {
        id: true,
        ownerId: true,
        parentId: true,
        folderId: true,
        notebookId: true,
        notebook: {
          select: {
            id: true,
            ownerId: true,
            visibility: true,
            classId: true,
            title: true,
          },
        },
        title: true,
        icon: true,
        coverColor: true,
        isPinned: true,
        orderKey: true,
        updatedAt: true,
        blocks: {
          orderBy: [{ orderKey: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          select: {
            id: true,
            pageId: true,
            type: true,
            content: true,
            propsJson: true,
            orderKey: true,
            linkedSetId: true,
            updatedAt: true,
            linkedSet: {
              select: {
                id: true,
                ownerId: true,
                visibility: true,
                classId: true,
                title: true,
                _count: { select: { cards: true } },
                cards: {
                  orderBy: { position: "asc" },
                  take: 12,
                  select: {
                    id: true,
                    term: true,
                    definition: true,
                    hint: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.notePage.findMany({
      where: { ownerId: base.ownerId, isArchived: false },
      select: { id: true, parentId: true, title: true, icon: true },
    }),
    db.classMember.findMany({
      where: { userId: actor.id },
      select: { classId: true },
    }),
  ]);

  if (!page) {
    throw new AppError(404, "NOT_FOUND", "Not sayfası bulunamadı.");
  }

  const memberClassIds = new Set(userMemberships.map((m) => m.classId));

  function canActorReadResource(res: {
    ownerId: string;
    visibility: string;
    classId: string | null;
  }): boolean {
    if (actor.role === "ADMIN" || res.ownerId === actor.id) return true;
    if (res.visibility === "PUBLIC") return true;
    if (
      res.visibility === "CLASS_ONLY" &&
      res.classId &&
      memberClassIds.has(res.classId)
    ) {
      return true;
    }
    return false;
  }

  const pageMap = new Map(allOwnerPages.map((p) => [p.id, p]));
  const breadcrumbs: Array<{ id: string; title: string; icon: string }> = [];
  const visitedBc = new Set<string>([page.id]);
  let cursor = page.parentId ? pageMap.get(page.parentId) : undefined;
  while (cursor && !visitedBc.has(cursor.id) && breadcrumbs.length < MAX_PAGE_TREE_DEPTH) {
    visitedBc.add(cursor.id);
    breadcrumbs.unshift({ id: cursor.id, title: cursor.title, icon: cursor.icon });
    cursor = cursor.parentId ? pageMap.get(cursor.parentId) : undefined;
  }

  // Alt sayfa sayısını hesapla (silme onay uyarısı için)
  const childrenByParent = new Map<string, string[]>();
  for (const p of allOwnerPages) {
    if (!p.parentId) continue;
    const list = childrenByParent.get(p.parentId) ?? [];
    list.push(p.id);
    childrenByParent.set(p.parentId, list);
  }
  let childPageCount = 0;
  const subStack = [...(childrenByParent.get(page.id) ?? [])];
  const subSeen = new Set<string>([page.id]);
  while (subStack.length > 0) {
    const cid = subStack.pop()!;
    if (subSeen.has(cid)) continue;
    subSeen.add(cid);
    childPageCount += 1;
    for (const grand of childrenByParent.get(cid) ?? []) {
      subStack.push(grand);
    }
  }

  const blocks: NoteBlockItem[] = page.blocks.map((b) => {
    const props = safeParseBlockProps(b.propsJson);
    const canReadSet = b.linkedSet ? canActorReadResource(b.linkedSet) : false;

    return {
      id: b.id,
      pageId: b.pageId,
      type: b.type as NoteBlockType,
      content: b.content,
      props,
      orderKey: b.orderKey,
      linkedSetId: canReadSet ? b.linkedSetId : null,
      embeddedSet:
        b.linkedSet && canReadSet
          ? {
              id: b.linkedSet.id,
              title: b.linkedSet.title,
              cardCount: b.linkedSet._count.cards,
              sampleCards: b.linkedSet.cards,
            }
          : null,
      updatedAt: b.updatedAt.toISOString(),
    };
  });

  const canReadNotebook = page.notebook ? canActorReadResource(page.notebook) : false;

  // [[Sayfa Başlığı]] çift yönlü geri bağlantıları (Backlinks) bul
  const normalizedTarget = page.title.trim().toLocaleLowerCase("tr-TR");
  const candidateBlocks =
    normalizedTarget.length >= 2
      ? await db.noteBlock.findMany({
          where: {
            pageId: { not: page.id },
            page: { ownerId: base.ownerId, isArchived: false },
            OR: [
              { content: { contains: "[[" } },
              { propsJson: { contains: "[[" } },
            ],
          },
          orderBy: { updatedAt: "desc" },
          take: 350,
          select: {
            content: true,
            propsJson: true,
            page: { select: { id: true, title: true, icon: true } },
          },
        })
      : [];

  const backlinksByPage = new Map<string, NoteBacklinkItem>();
  const wikiPattern = /\[\[([^\[\]\n]{1,160})\]\]/g;
  for (const cb of candidateBlocks) {
    if (backlinksByPage.has(cb.page.id)) continue;
    const bodyText = safeParseBlockProps(cb.propsJson).body ?? "";
    const combined = `${cb.content}\n${bodyText}`;
    let m: RegExpExecArray | null;
    wikiPattern.lastIndex = 0;
    while ((m = wikiPattern.exec(combined)) !== null) {
      const refTitle = (m[1] ?? "").trim().toLocaleLowerCase("tr-TR");
      if (refTitle === normalizedTarget) {
        backlinksByPage.set(cb.page.id, {
          pageId: cb.page.id,
          title: cb.page.title,
          icon: cb.page.icon,
          excerpt: (cb.content.trim() || bodyText.trim()).slice(0, 140),
        });
        break;
      }
    }
    if (backlinksByPage.size >= 24) break;
  }

  return {
    id: page.id,
    editorId: actor.id,
    ownerId: page.ownerId,
    parentId: page.parentId,
    folderId: page.folderId,
    notebookId: canReadNotebook ? page.notebookId : null,
    notebookTitle: canReadNotebook ? (page.notebook?.title ?? null) : null,
    title: page.title,
    icon: page.icon,
    coverColor: (page.coverColor as NoteCoverColor | null) ?? null,
    isPinned: page.isPinned,
    orderKey: page.orderKey,
    updatedAt: page.updatedAt.toISOString(),
    childPageCount,
    breadcrumbs,
    backlinks: Array.from(backlinksByPage.values()),
    blocks,
    flashcardCandidates: extractFlashcardCandidatesFromBlocks(blocks),
  };
}

export async function createNotePageForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = createNotePageSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz not sayfası verisi.",
    );
  }

  const data = parsed.data;
  if (data.parentId) {
    const parent = await assertNotePageOwnership(data.parentId, actor);
    if (parent.ownerId !== actor.id) {
      throw new AppError(403, "FORBIDDEN", "Üst sayfa size ait olmalıdır.");
    }
    await assertValidParentAndDepth(null, data.parentId, actor.id);
  }
  if (data.folderId) {
    await assertFolderOwnership(data.folderId, actor);
  }
  if (data.notebookId) {
    await assertNotebookReadAccess(data.notebookId, actor);
  }

  const lastSibling = await db.notePage.findFirst({
    where: {
      ownerId: actor.id,
      parentId: data.parentId ?? null,
      isArchived: false,
    },
    orderBy: { orderKey: "desc" },
    select: { orderKey: true },
  });
  const nextPageOrderKey = betweenOrderKeys(lastSibling?.orderKey ?? null, null);

  const drafts = data.initialMarkdown
    ? parseMarkdownToBlockDrafts(data.initialMarkdown)
    : [{ type: "PARAGRAPH" as const, content: "", props: {} }];
  const blockOrderKeys = generateSequentialOrderKeys(drafts.length, null, null);

  return db.$transaction(async (tx) => {
    const page = await tx.notePage.create({
      data: {
        ownerId: actor.id,
        parentId: data.parentId ?? null,
        folderId: data.folderId ?? null,
        notebookId: data.notebookId ?? null,
        title: data.title,
        icon: data.icon ?? "📝",
        coverColor: data.coverColor ?? null,
        orderKey: nextPageOrderKey,
      },
      select: { id: true, title: true, icon: true },
    });

    await tx.noteBlock.createMany({
      data: drafts.map((draft, index) => ({
        pageId: page.id,
        type: draft.type,
        content: draft.content,
        propsJson: JSON.stringify(draft.props ?? {}),
        orderKey: blockOrderKeys[index]!,
      })),
    });

    return page;
  });
}

export async function updateNotePageMetaForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = updateNotePageMetaSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz sayfa güncelleme verisi.",
    );
  }

  const data = parsed.data;
  const existing = await assertNotePageOwnership(data.pageId, actor);

  let nextOrderKey: string | undefined;
  if (data.parentId !== undefined && data.parentId !== existing.parentId) {
    if (data.parentId !== null) {
      await assertValidParentAndDepth(existing.id, data.parentId, existing.ownerId);
    }
    const lastSibling = await db.notePage.findFirst({
      where: {
        ownerId: existing.ownerId,
        parentId: data.parentId,
        isArchived: false,
        id: { not: existing.id },
      },
      orderBy: { orderKey: "desc" },
      select: { orderKey: true },
    });
    nextOrderKey = betweenOrderKeys(lastSibling?.orderKey ?? null, null);
  }

  if (data.notebookId) {
    await assertNotebookReadAccess(data.notebookId, actor);
  }

  return db.notePage.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.icon !== undefined ? { icon: data.icon } : {}),
      ...(data.coverColor !== undefined ? { coverColor: data.coverColor } : {}),
      ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
      ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
      ...(nextOrderKey !== undefined ? { orderKey: nextOrderKey } : {}),
      ...(data.notebookId !== undefined ? { notebookId: data.notebookId } : {}),
    },
    select: {
      id: true,
      title: true,
      icon: true,
      coverColor: true,
      isPinned: true,
      parentId: true,
      notebookId: true,
    },
  });
}

export async function deleteNotePageForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = deleteNotePageSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sayfa kimliği.");
  }

  const target = await assertNotePageOwnership(parsed.data.pageId, actor);

  const allPages = await db.notePage.findMany({
    where: { ownerId: target.ownerId },
    select: { id: true, parentId: true },
  });
  const childrenByParent = new Map<string, string[]>();
  for (const p of allPages) {
    if (!p.parentId) continue;
    const list = childrenByParent.get(p.parentId) ?? [];
    list.push(p.id);
    childrenByParent.set(p.parentId, list);
  }

  const visited = new Set<string>();
  const toDeleteIds: string[] = [];
  const stack = [target.id];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current)) continue;
    visited.add(current);
    toDeleteIds.push(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      stack.push(childId);
    }
  }

  const doomedMediaBlocks = await db.noteBlock.findMany({
    where: { pageId: { in: toDeleteIds }, type: "IMAGE" },
    select: { propsJson: true },
  });
  const candidateMediaFiles = Array.from(
    new Set(
      doomedMediaBlocks
        .map((b) => safeParseBlockProps(b.propsJson).mediaFile)
        .filter((f): f is string => Boolean(f)),
    ),
  );

  await db.notePage.deleteMany({
    where: { id: { in: toDeleteIds }, ownerId: target.ownerId },
  });

  for (const mf of candidateMediaFiles) {
    const stillUsed = await db.noteBlock.count({
      where: {
        page: { ownerId: target.ownerId },
        propsJson: { contains: mf },
      },
    });
    if (stillUsed === 0) {
      await deleteUserNoteImageIfExists(target.ownerId, mf);
    }
  }

  return { deletedIds: toDeleteIds };
}

async function resolveInsertionOrderKey(params: {
  pageId: string;
  excludeBlockId?: string;
  afterBlockId?: string | null;
  beforeBlockId?: string | null;
  requireNeighborIfMultiBlock?: boolean;
}): Promise<string> {
  const {
    pageId,
    excludeBlockId,
    afterBlockId,
    beforeBlockId,
    requireNeighborIfMultiBlock,
  } = params;

  if (afterBlockId && beforeBlockId && afterBlockId === beforeBlockId) {
    throw new AppError(
      400,
      "INVALID_NEIGHBORS",
      "Önceki ve sonraki komşu blok aynı olamaz.",
    );
  }
  if (
    excludeBlockId &&
    (afterBlockId === excludeBlockId || beforeBlockId === excludeBlockId)
  ) {
    throw new AppError(
      400,
      "INVALID_NEIGHBORS",
      "Blok kendi kendisinin komşusu olarak taşınamaz.",
    );
  }

  async function computeFromCurrentKeys(): Promise<string> {
    const pageBlocks = await db.noteBlock.findMany({
      where: {
        pageId,
        ...(excludeBlockId ? { id: { not: excludeBlockId } } : {}),
      },
      orderBy: [{ orderKey: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: { id: true, orderKey: true },
    });

    if (pageBlocks.length === 0) {
      return betweenOrderKeys(null, null);
    }

    if (!afterBlockId && !beforeBlockId) {
      if (requireNeighborIfMultiBlock) {
        throw new AppError(
          400,
          "MISSING_NEIGHBOR",
          "Çok bloklu sayfada taşıma için hedef komşu blok belirtilmelidir.",
        );
      }
      const last = pageBlocks[pageBlocks.length - 1]!;
      return betweenOrderKeys(last.orderKey, null);
    }

    const indexById = new Map(pageBlocks.map((b, idx) => [b.id, idx]));
    let prevKey: string | null = null;
    let nextKey: string | null = null;

    if (afterBlockId && beforeBlockId) {
      const aIdx = indexById.get(afterBlockId);
      const bIdx = indexById.get(beforeBlockId);
      if (aIdx === undefined || bIdx === undefined) {
        throw new AppError(400, "NEIGHBOR_NOT_FOUND", "Komşu blok bulunamadı.");
      }
      const aKey = pageBlocks[aIdx]!.orderKey;
      const bKey = pageBlocks[bIdx]!.orderKey;
      if (aKey === bKey) {
        // Eşzamanlı yazımlardan oluşmuş eşit orderKey çakışmasını kullanıcının istediği sırayla onar
        if (aIdx > bIdx) {
          const temp = pageBlocks[aIdx]!;
          pageBlocks[aIdx] = pageBlocks[bIdx]!;
          pageBlocks[bIdx] = temp;
        }
        const freshKeys = generateSequentialOrderKeys(pageBlocks.length, null, null);
        await db.$transaction(
          pageBlocks.map((blk, idx) =>
            db.noteBlock.update({
              where: { id: blk.id },
              data: { orderKey: freshKeys[idx]! },
              select: { id: true },
            }),
          ),
        );
        return "";
      }
      if (aIdx >= bIdx) {
        throw new AppError(
          400,
          "INVALID_NEIGHBOR_ORDER",
          "Komşu blokların sırası geçersiz.",
        );
      }
      prevKey = aKey;
      nextKey = bKey;
    } else if (afterBlockId) {
      const aIdx = indexById.get(afterBlockId);
      if (aIdx === undefined) {
        throw new AppError(400, "NEIGHBOR_NOT_FOUND", "Önceki komşu blok bulunamadı.");
      }
      prevKey = pageBlocks[aIdx]!.orderKey;
      nextKey = pageBlocks[aIdx + 1]?.orderKey ?? null;
    } else if (beforeBlockId) {
      const bIdx = indexById.get(beforeBlockId);
      if (bIdx === undefined) {
        throw new AppError(400, "NEIGHBOR_NOT_FOUND", "Sonraki komşu blok bulunamadı.");
      }
      prevKey = bIdx > 0 ? pageBlocks[bIdx - 1]!.orderKey : null;
      nextKey = pageBlocks[bIdx]!.orderKey;
    }

    if (prevKey !== null && nextKey !== null && prevKey >= nextKey) {
      // Eşzamanlı yazımlardan oluşmuş olabilecek aynı orderKey durumunu onar
      await rebalancePageBlockOrderKeys(pageId);
      return "";
    }

    return betweenOrderKeys(prevKey, nextKey);
  }

  const firstAttempt = await computeFromCurrentKeys();
  if (firstAttempt !== "") return firstAttempt;
  const secondAttempt = await computeFromCurrentKeys();
  if (secondAttempt === "") {
    throw new AppError(409, "ORDER_CONFLICT", "Blok sırası güncellenemedi, lütfen tekrar deneyin.");
  }
  return secondAttempt;
}

export async function insertNoteBlockForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
): Promise<NoteBlockItem> {
  const actor = await requireAuth(actorOverride);
  const parsed = insertNoteBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz blok verisi.",
    );
  }

  const data = parsed.data;
  await assertNotePageOwnership(data.pageId, actor);

  if (data.linkedSetId) {
    await assertSetReadAccess(data.linkedSetId, actor);
  }

  const orderKey = await resolveInsertionOrderKey({
    pageId: data.pageId,
    afterBlockId: data.afterBlockId,
    beforeBlockId: data.beforeBlockId,
  });
  const props = data.props ?? {};

  const [created] = await db.$transaction([
    db.noteBlock.create({
      data: {
        pageId: data.pageId,
        type: data.type,
        content: data.content,
        propsJson: JSON.stringify(props),
        orderKey,
        linkedSetId: data.linkedSetId ?? null,
      },
    }),
    db.notePage.update({
      where: { id: data.pageId },
      data: { updatedAt: new Date() },
      select: { id: true },
    }),
  ]);

  return {
    id: created.id,
    pageId: created.pageId,
    type: created.type as NoteBlockType,
    content: created.content,
    props,
    orderKey: created.orderKey,
    linkedSetId: created.linkedSetId,
    embeddedSet: null,
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateNoteBlockForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
): Promise<NoteBlockItem> {
  const actor = await requireAuth(actorOverride);
  const parsed = updateNoteBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz blok güncellemesi.",
    );
  }

  const data = parsed.data;
  const block = await db.noteBlock.findUnique({
    where: { id: data.blockId },
    select: {
      id: true,
      pageId: true,
      type: true,
      content: true,
      propsJson: true,
      orderKey: true,
      linkedSetId: true,
    },
  });
  if (!block) {
    throw new AppError(404, "NOT_FOUND", "Not bloğu bulunamadı.");
  }

  await assertNotePageOwnership(block.pageId, actor);

  if (data.linkedSetId) {
    await assertSetReadAccess(data.linkedSetId, actor);
  }

  const nextProps =
    data.props !== undefined ? data.props : safeParseBlockProps(block.propsJson);

  const [updated] = await db.$transaction([
    db.noteBlock.update({
      where: { id: block.id },
      data: {
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.props !== undefined
          ? { propsJson: JSON.stringify(nextProps) }
          : {}),
        ...(data.linkedSetId !== undefined
          ? { linkedSetId: data.linkedSetId }
          : {}),
      },
    }),
    db.notePage.update({
      where: { id: block.pageId },
      data: { updatedAt: new Date() },
      select: { id: true },
    }),
  ]);

  return {
    id: updated.id,
    pageId: updated.pageId,
    type: updated.type as NoteBlockType,
    content: updated.content,
    props: nextProps,
    orderKey: updated.orderKey,
    linkedSetId: updated.linkedSetId,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function moveNoteBlockForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = moveNoteBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz blok taşıma isteği.");
  }

  const { blockId, afterBlockId, beforeBlockId } = parsed.data;
  const block = await db.noteBlock.findUnique({
    where: { id: blockId },
    select: { id: true, pageId: true },
  });
  if (!block) {
    throw new AppError(404, "NOT_FOUND", "Taşınacak blok bulunamadı.");
  }
  await assertNotePageOwnership(block.pageId, actor);

  const nextOrderKey = await resolveInsertionOrderKey({
    pageId: block.pageId,
    excludeBlockId: block.id,
    afterBlockId,
    beforeBlockId,
    requireNeighborIfMultiBlock: true,
  });

  const [updated] = await db.$transaction([
    db.noteBlock.update({
      where: { id: block.id },
      data: { orderKey: nextOrderKey },
      select: { id: true, orderKey: true },
    }),
    db.notePage.update({
      where: { id: block.pageId },
      data: { updatedAt: new Date() },
      select: { id: true },
    }),
  ]);

  return updated;
}

export async function deleteNoteBlockForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = deleteNoteBlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz blok kimliği.");
  }

  const block = await db.noteBlock.findUnique({
    where: { id: parsed.data.blockId },
    select: { id: true, pageId: true, propsJson: true },
  });
  if (!block) {
    throw new AppError(404, "NOT_FOUND", "Silinecek blok bulunamadı.");
  }
  const page = await assertNotePageOwnership(block.pageId, actor);
  const removedMedia = safeParseBlockProps(block.propsJson).mediaFile;

  await db.$transaction(async (tx) => {
    await tx.noteBlock.delete({ where: { id: block.id } });
    const remaining = await tx.noteBlock.count({ where: { pageId: block.pageId } });
    if (remaining === 0) {
      await tx.noteBlock.create({
        data: {
          pageId: block.pageId,
          type: "PARAGRAPH",
          content: "",
          propsJson: "{}",
          orderKey: betweenOrderKeys(null, null),
        },
      });
    }
    await tx.notePage.update({
      where: { id: block.pageId },
      data: { updatedAt: new Date() },
    });
  });

  if (removedMedia) {
    const stillUsed = await db.noteBlock.count({
      where: {
        page: { ownerId: page.ownerId },
        propsJson: { contains: removedMedia },
      },
    });
    if (stillUsed === 0) {
      await deleteUserNoteImageIfExists(page.ownerId, removedMedia);
    }
  }

  return { deletedId: block.id };
}

export async function exportNotePageMarkdownForUser(
  rawPageId: string,
  actorOverride?: AuthenticatedActor,
): Promise<{ filename: string; markdown: string }> {
  const idCheck = deleteNotePageSchema.safeParse({ pageId: rawPageId });
  if (!idCheck.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz sayfa kimliği.");
  }
  const detail = await getNotePageDetailForUser(idCheck.data.pageId, actorOverride);
  const markdown = serializeBlocksToMarkdown(
    detail.title,
    detail.icon,
    detail.blocks,
  );
  const slug =
    detail.title
      .toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9ğüşıöç]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "lorn-not";

  return {
    filename: `${slug}.md`,
    markdown,
  };
}

export async function importMarkdownAsNotePageForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = importMarkdownNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz Markdown verisi.",
    );
  }

  return createNotePageForUser(
    {
      title: parsed.data.title,
      icon: "📄",
      parentId: parsed.data.parentId ?? null,
      initialMarkdown: parsed.data.markdown,
    },
    actor,
  );
}

export async function sendNotebookEntryToNotesForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = sendNotebookEntryToNotesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz aktarım verisi.",
    );
  }

  const data = parsed.data;
  const notebook = await assertNotebookReadAccess(data.notebookId, actor);
  const drafts = parseMarkdownToBlockDrafts(data.markdownContent);

  if (data.citations && data.citations.length > 0) {
    const uniqueRefs = Array.from(
      new Map(
        data.citations.map((c) => [
          `${c.sourceTitle}:${c.pageNumber}`,
          `${c.sourceTitle} (s. ${c.pageNumber})`,
        ]),
      ).values(),
    ).slice(0, 12);

    drafts.push({
      type: "CALLOUT",
      content: `Kaynak Defteri Atıfları (${notebook.title}): ${uniqueRefs.join(" • ")}`,
      props: {
        tone: "info",
        icon: "📚",
        notebookId: notebook.id,
      },
    });
  }

  if (data.targetPageId) {
    const targetPage = await assertNotePageOwnership(data.targetPageId, actor);
    const lastBlock = await db.noteBlock.findFirst({
      where: { pageId: targetPage.id },
      orderBy: { orderKey: "desc" },
      select: { orderKey: true },
    });

    const toInsert = [
      {
        type: "DIVIDER" as const,
        content: "",
        props: {},
      },
      ...(data.entryLabel
        ? [
            {
              type: "HEADING_2" as const,
              content: data.entryLabel,
              props: {},
            },
          ]
        : []),
      ...drafts,
    ];

    const keys = generateSequentialOrderKeys(
      toInsert.length,
      lastBlock?.orderKey ?? null,
      null,
    );

    await db.$transaction([
      db.noteBlock.createMany({
        data: toInsert.map((d, idx) => ({
          pageId: targetPage.id,
          type: d.type,
          content: d.content,
          propsJson: JSON.stringify(d.props ?? {}),
          orderKey: keys[idx]!,
        })),
      }),
      db.notePage.update({
        where: { id: targetPage.id },
        data: {
          updatedAt: new Date(),
          notebookId: targetPage.notebookId ?? data.notebookId,
        },
      }),
    ]);

    return {
      pageId: targetPage.id,
      pageTitle: targetPage.title,
      addedBlockCount: toInsert.length,
    };
  }

  const title =
    data.newPageTitle?.trim() ||
    `${notebook.title} — ${data.entryLabel || "Ders Özeti Notları"}`.slice(0, 160);

  const lastSibling = await db.notePage.findFirst({
    where: { ownerId: actor.id, parentId: null, isArchived: false },
    orderBy: { orderKey: "desc" },
    select: { orderKey: true },
  });
  const pageOrderKey = betweenOrderKeys(lastSibling?.orderKey ?? null, null);
  const keys = generateSequentialOrderKeys(drafts.length, null, null);

  const created = await db.$transaction(async (tx) => {
    const page = await tx.notePage.create({
      data: {
        ownerId: actor.id,
        notebookId: notebook.id,
        title,
        icon: "📘",
        coverColor: "indigo",
        orderKey: pageOrderKey,
      },
      select: { id: true, title: true },
    });

    await tx.noteBlock.createMany({
      data: drafts.map((d, idx) => ({
        pageId: page.id,
        type: d.type,
        content: d.content,
        propsJson: JSON.stringify(d.props ?? {}),
        orderKey: keys[idx]!,
      })),
    });

    return page;
  });

  return {
    pageId: created.id,
    pageTitle: created.title,
    addedBlockCount: drafts.length,
  };
}

export async function createStudySetFromNotePageForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = createStudySetFromNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz bilgi kartı seti verisi.",
    );
  }

  const data = parsed.data;
  const page = await assertNotePageOwnership(data.pageId, actor);
  if (page.ownerId !== actor.id) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Yalnızca kendi not sayfanızdan kişisel bilgi kartı seti oluşturabilirsiniz.",
    );
  }

  const createdSet = await createStudySetForUser(
    {
      title: data.title,
      description:
        data.description || `"${page.title}" not sayfasından oluşturuldu.`,
      visibility: "PRIVATE",
      cards: data.cards.map((c) => ({
        term: c.term,
        definition: c.definition,
        hint: c.hint ?? "",
      })),
    },
    actor,
  );

  if (data.embedInPage) {
    await insertNoteBlockForUser(
      {
        pageId: page.id,
        type: "STUDY_SET_EMBED",
        content: createdSet.title,
        linkedSetId: createdSet.id,
        props: { setTitle: createdSet.title },
      },
      actor,
    );
  }

  return {
    pageId: page.id,
    setId: createdSet.id,
    title: createdSet.title,
    cardCount: data.cards.length,
  };
}
