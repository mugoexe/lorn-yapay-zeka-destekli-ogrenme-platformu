import { conversationContext, selectionKey } from "./memory";
import DOMPurify from "isomorphic-dompurify";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertFolderOwnership,
  assertNotebookReadAccess,
  assertNotebookWriteAccess,
  requireAuth,
} from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import {
  ingestPastedTextOrUrlSource,
  ingestUploadedFileBuffer,
  type IngestedDocumentResult,
} from "@/server/documents/ingest";
import { ingestExternalUrlOrYouTubeSource } from "@/server/documents/web-youtube-ingest";
import { requestedStyle } from "@/server/ai/summary-style";
import { intent } from "@/server/ai/course";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import { generateGroundedNotebookResponse, type CitationItem } from "@/server/ai/provider";
import {
  addPastedSourceSchema,
  addWebOrYouTubeSourceSchema,
  createNotebookSchema,
  deleteNotebookSourceSchema,
  notebookAskQuestionSchema,
  notebookSummaryRequestSchema,
  toggleAllSourcesSchema,
  toggleSavedNoteSchema,
  toggleSourceSelectionSchema,
} from "@/features/notebook-studio/schemas";

export interface NotebookSourceMeta {
  id: string;
  title: string;
  sourceType: string;
  sourceUrl?: string | null;
  pageCount: number;
  byteSize: number;
  isSelected: boolean;
  createdAt: string;
}

export interface NotebookMessageItem {
  id: string;
  role: "USER" | "ASSISTANT" | "SUMMARY" | "NOTE";
  content: string;
  citations: CitationItem[];
  processing?: {
    strategy?: import("@/server/ai/hybrid").Strategy;
    calls: number;
    accepted: boolean;
    expanded: boolean;
    timing?: import("@/server/ai/agent").Trace["timing"];
    reason?: string;
  };
  isSavedNote: boolean;
  createdAt: string;
}

export async function createNotebookForUser(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = createNotebookSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz not defteri verisi.",
    );
  }

  if (parsed.data.folderId) {
    await assertFolderOwnership(parsed.data.folderId, actor);
  }

  return db.notebook.create({
    data: {
      ownerId: actor.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      folderId: parsed.data.folderId ?? null,
    },
    select: { id: true, title: true },
  });
}

async function persistIngestedDocument(notebookId: string, ingested: IngestedDocumentResult) {
  return db.$transaction(async (tx) => {
    const source = await tx.notebookSource.create({
      data: {
        notebookId,
        title: ingested.title,
        sourceType: ingested.sourceType,
        sourceUrl: ingested.sourceUrl ?? null,
        storagePath: ingested.storagePath,
        mimeType: ingested.mimeType,
        byteSize: ingested.byteSize,
        pageCount: ingested.pageCount,
        contentHash: ingested.contentHash,
        isSelected: true,
        status: "READY",
      },
      select: {
        id: true,
        title: true,
        sourceType: true,
        pageCount: true,
        byteSize: true,
        isSelected: true,
        createdAt: true,
      },
    });

    await tx.sourceChunk.createMany({
      data: ingested.chunks.map((c) => ({
        sourceId: source.id,
        notebookId,
        chunkIndex: c.chunkIndex,
        pageNumber: c.pageNumber,
        content: c.content,
        embeddingJson: JSON.stringify(c.embedding),
      })),
    });

    return source;
  });
}

export async function uploadFileSourceToNotebook(
  params: {
    notebookId: string;
    originalFilename: string;
    mimeType: string;
    buffer: Buffer;
  },
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const rate = checkRateLimit(`upload:${actor.id}`, 15, 60_000);
  if (!rate.allowed) {
    throw new AppError(429, "RATE_LIMITED", "Çok sık dosya yükleme isteği gönderildi.");
  }

  await assertNotebookWriteAccess(params.notebookId, actor);
  const ingested = await ingestUploadedFileBuffer({
    originalFilename: params.originalFilename,
    mimeType: params.mimeType,
    buffer: params.buffer,
  });

  return {
    ...(await persistIngestedDocument(params.notebookId, ingested)),
    ocrPages: ingested.ocrPages,
  };
}

export async function addPastedSourceForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = addPastedSourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz kaynak verisi.",
    );
  }

  await assertNotebookWriteAccess(parsed.data.notebookId, actor);
  const sanitizedText = DOMPurify.sanitize(parsed.data.content, { ALLOWED_TAGS: [] });
  const ingested = ingestPastedTextOrUrlSource({
    title: parsed.data.title,
    content: sanitizedText,
    sourceType: parsed.data.sourceType,
  });

  return persistIngestedDocument(parsed.data.notebookId, ingested);
}

export async function addWebOrYouTubeSourceForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const rate = checkRateLimit(`web-source:${actor.id}`, 15, 60_000);
  if (!rate.allowed) {
    throw new AppError(
      429,
      "RATE_LIMITED",
      "Çok sık web/YouTube kaynağı eklendi, lütfen bekleyin.",
    );
  }

  const parsed = addWebOrYouTubeSourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz YouTube veya Web bağlantısı.",
    );
  }

  await assertNotebookWriteAccess(parsed.data.notebookId, actor);
  const ingested = await ingestExternalUrlOrYouTubeSource({
    url: parsed.data.url,
    customTitle: parsed.data.customTitle,
    manualTranscript: parsed.data.manualTranscript,
  });

  return persistIngestedDocument(parsed.data.notebookId, ingested);
}

export async function toggleNotebookSourceForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = toggleSourceSelectionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz kaynak seçim verisi.");
  }

  await assertNotebookWriteAccess(parsed.data.notebookId, actor);
  return db.notebookSource.updateMany({
    where: { id: parsed.data.sourceId, notebookId: parsed.data.notebookId },
    data: { isSelected: parsed.data.isSelected },
  });
}

export async function toggleAllNotebookSourcesForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = toggleAllSourcesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz toplu seçim verisi.");
  }

  await assertNotebookWriteAccess(parsed.data.notebookId, actor);
  return db.notebookSource.updateMany({
    where: { notebookId: parsed.data.notebookId },
    data: { isSelected: parsed.data.isSelected },
  });
}

export async function deleteNotebookSourceForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = deleteNotebookSourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz kaynak silme isteği.");
  }

  await assertNotebookWriteAccess(parsed.data.notebookId, actor);
  await db.notebookSource.deleteMany({
    where: { id: parsed.data.sourceId, notebookId: parsed.data.notebookId },
  });
  return { deletedId: parsed.data.sourceId };
}

export async function generateNotebookSummaryForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = notebookSummaryRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz özetleme isteği.");
  }

  await assertNotebookReadAccess(parsed.data.notebookId, actor);
  const chunks = await retrieveSelectedNotebookChunks({
    notebookId: parsed.data.notebookId,
    whole: true,
  });

  const rag = await generateGroundedNotebookResponse({
    userId: actor.id,
    mode: "SUMMARY",
    summaryStyle: parsed.data.summaryStyle,
    chunks,
  });

  await assertNotebookReadAccess(parsed.data.notebookId, actor);
  const saved = await db.$transaction(async (tx) => {
    await validateSelection(tx, parsed.data.notebookId, chunks);
    return tx.notebookMessage.create({
      data: {
        notebookId: parsed.data.notebookId,
        role: "SUMMARY",
        actorId: actor.id,
        content: rag.answerMarkdown,
        citationsJson: JSON.stringify(rag.citations),
        isSavedNote: false,
      },
      select: {
        id: true,
        role: true,
        content: true,
        isSavedNote: true,
        createdAt: true,
      },
    });
  });
  return {
    message: {
      id: saved.id,
      role: saved.role as "SUMMARY",
      content: saved.content,
      processing: processInfo(rag),
      citations: rag.citations,
      isSavedNote: saved.isSavedNote,
      createdAt: saved.createdAt.toISOString(),
    },
    cacheHit: rag.cacheHit,
    model: rag.model,
  };
}

export async function askNotebookQuestionForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
  stream?: { signal: AbortSignal; preview: (title: string, page: number, excerpt: string) => void },
) {
  const started = performance.now();
  stream?.signal.throwIfAborted();
  const actor = await requireAuth(actorOverride);
  const parsed = notebookAskQuestionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz soru formatı.",
    );
  }

  const rate = checkRateLimit(`rag-qa:${actor.id}`, 25, 60_000);
  if (!rate.allowed) {
    throw new AppError(429, "RATE_LIMITED", "Çok sık soru gönderildi, lütfen bekleyin.");
  }

  await assertNotebookReadAccess(parsed.data.notebookId, actor);
  const kind = intent(parsed.data.question);
  const memory = await conversationContext(
    parsed.data.notebookId,
    actor.id,
    parsed.data.question,
    !!parsed.data.resetContext,
    parsed.data.topicId,
  );
  const request = {
    notebookId: parsed.data.notebookId,
    query: kind === "summary" ? undefined : memory.resolved,
    whole: kind === "summary",
    topK: kind === "summary" ? 16 : 20,
  };
  const searchStart = performance.now();
  let chunks = await retrieveSelectedNotebookChunks({ ...request, semantic: false });
  let searchTime = performance.now() - searchStart;
  const refine =
    kind === "summary"
      ? undefined
      : {
          limit: request.topK,
          retrieve: async () => {
            await assertNotebookReadAccess(request.notebookId, actor);
            const tick = performance.now();
            const expanded = await retrieveSelectedNotebookChunks({
              ...request,
              semantic: true,
              signal: stream?.signal,
            });
            searchTime += performance.now() - tick;
            if ((await selectionKey(request.notebookId)) !== memory.contextKey)
              throw new AppError(
                409,
                "STALE_CONTEXT",
                "Kaynak seçimi değişti. Soruyu yeniden gönder.",
              );
            chunks = expanded;
            return expanded;
          },
        };
  const rag = await generateGroundedNotebookResponse({
    userId: actor.id,
    mode: kind === "summary" ? "SUMMARY" : "QA",
    summaryStyle: requestedStyle(parsed.data.question, parsed.data.summaryStyle),
    question: memory.resolved,
    signal: stream?.signal,
    preview: stream?.preview,
    refine,
    chunks,
  });

  await assertNotebookReadAccess(parsed.data.notebookId, actor);
  stream?.signal.throwIfAborted();
  const assistantMsg = await db.$transaction(async (tx) => {
    await validateSelection(tx, parsed.data.notebookId, chunks);
    stream?.signal.throwIfAborted();
    await tx.notebookMessage.create({
      data: {
        notebookId: parsed.data.notebookId,
        role: "USER",
        actorId: actor.id,
        topic:
          rag.citations.length &&
          /× [\d.,]+ TL/.test(rag.answerMarkdown) &&
          /= [\d.,]+ TL/.test(rag.answerMarkdown)
            ? memory.topic?.replace(/ · TL$/, "") + " · TL"
            : memory.topic,
        contextKey: memory.contextKey,
        content: parsed.data.question,
      },
    });
    return tx.notebookMessage.create({
      data: {
        notebookId: parsed.data.notebookId,
        role: "ASSISTANT",
        actorId: actor.id,
        content: rag.answerMarkdown,
        citationsJson: JSON.stringify(rag.citations),
      },
      select: {
        id: true,
        role: true,
        content: true,
        isSavedNote: true,
        createdAt: true,
      },
    });
  });

  if (rag.trace?.timing) {
    rag.trace.timing.retrieval = Math.round(searchTime);
    rag.trace.timing.total = Math.round(performance.now() - started);
  }
  return {
    route: rag.route,
    trace: rag.trace,
    subject: memory.subject,
    message: {
      id: assistantMsg.id,
      role: "ASSISTANT" as const,
      content: assistantMsg.content,
      processing: processInfo(rag),
      citations: rag.citations,
      isSavedNote: assistantMsg.isSavedNote,
      createdAt: assistantMsg.createdAt.toISOString(),
    },
    cacheHit: rag.cacheHit,
    model: rag.model,
  };
}

export async function toggleMessageSavedNoteForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = toggleSavedNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz not kaydetme isteği.");
  }

  const book = await assertNotebookReadAccess(parsed.data.notebookId, actor);
  const changed = await db.notebookMessage.updateMany({
    where: {
      id: parsed.data.messageId,
      notebookId: parsed.data.notebookId,
      OR: [{ actorId: actor.id }, ...(actor.id === book.ownerId ? [{ actorId: null }] : [])],
    },
    data: { isSavedNote: parsed.data.isSavedNote },
  });

  if (!changed.count) throw new AppError(404, "NOT_FOUND", "Mesaj bulunamadı.");
  return { id: parsed.data.messageId, isSavedNote: parsed.data.isSavedNote };
}

export async function getNotebookWorkspaceData(
  notebookId: string,
  actor: AuthenticatedActor | null,
) {
  const book = await assertNotebookReadAccess(notebookId, actor);

  // Performans: Liste sorgusunda ham SourceChunk metinlerini veya embeddinglerini ASLA çekme
  const notebook = await db.notebook.findUnique({
    where: { id: notebookId },
    select: {
      id: true,
      ownerId: true,
      title: true,
      description: true,
      updatedAt: true,
      sources: {
        orderBy: { createdAt: "asc" },

        select: {
          id: true,
          title: true,
          sourceType: true,
          contentHash: true,
          sourceUrl: true,
          pageCount: true,
          byteSize: true,
          isSelected: true,
          createdAt: true,
        },
      },
      messages: {
        where: {
          role: { not: "NOTE" },
          OR: actor
            ? [{ actorId: actor.id }, ...(actor.id === book.ownerId ? [{ actorId: null }] : [])]
            : [],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 80,
        select: {
          id: true,
          role: true,
          content: true,
          citationsJson: true,
          isSavedNote: true,
          createdAt: true,
        },
      },
    },
  });

  if (!notebook) {
    throw new AppError(404, "NOT_FOUND", "Not defteri bulunamadı.");
  }

  const pinned = actor
    ? await db.notebookMessage.findMany({
        where: {
          notebookId,
          isSavedNote: true,
          OR: [{ actorId: actor.id }, ...(book.ownerId === actor.id ? [{ actorId: null }] : [])],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          role: true,
          content: true,
          citationsJson: true,
          isSavedNote: true,
          createdAt: true,
        },
      })
    : [];
  const serialize = (m: (typeof notebook.messages)[number]): NotebookMessageItem => {
    let citations: CitationItem[] = [];
    if (m.citationsJson) {
      try {
        citations = (JSON.parse(m.citationsJson) as CitationItem[]).filter((c) =>
          notebook.sources.some(
            (s) =>
              s.id === c.sourceId && s.isSelected && (!c.version || s.contentHash === c.version),
          ),
        );
      } catch {
        citations = [];
      }
    }
    return {
      id: m.id,
      role: m.role as NotebookMessageItem["role"],
      content: m.content,
      citations,
      isSavedNote: m.isSavedNote,
      createdAt: m.createdAt.toISOString(),
    };
  };
  const messages = notebook.messages.reverse().map(serialize);
  const savedNotes = pinned.map(serialize);

  const sources: NotebookSourceMeta[] = notebook.sources.map((s) => ({
    id: s.id,
    title: s.title,
    sourceType: s.sourceType,
    sourceUrl: s.sourceUrl,
    pageCount: s.pageCount,
    byteSize: s.byteSize,
    isSelected: s.isSelected,
    createdAt: s.createdAt.toISOString(),
  }));

  return {
    id: notebook.id,
    ownerId: notebook.ownerId,
    title: notebook.title,
    description: notebook.description,
    sources,
    messages,
    savedNotes,
  };
}

async function validateSelection(
  tx: import("@prisma/client").Prisma.TransactionClient,
  notebookId: string,
  chunks: readonly import("@/server/ai/prompts/notebook").PromptChunkContext[],
) {
  const sources = await tx.notebookSource.findMany({
    where: { notebookId: notebookId, isSelected: true },
    select: { id: true, contentHash: true },
  });
  if (chunks.some((c) => !sources.some((s) => s.id === c.sourceId && s.contentHash === c.version)))
    throw new AppError(409, "STALE", "Kaynak seçimi veya sürümü değişti. Soruyu yeniden gönder.");
}

function processInfo(rag: Awaited<ReturnType<typeof generateGroundedNotebookResponse>>) {
  return {
    strategy: rag.trace?.strategy,
    calls: rag.trace?.modelCalls ?? 0,
    accepted: rag.route === "model",
    expanded: !!rag.trace?.semanticRetry,
    timing: rag.trace?.timing,
    reason:
      rag.trace?.incomplete?.join(", ") ??
      (rag.trace?.rejection ? "Model taslağı doğrulanamadı." : undefined),
  };
}
