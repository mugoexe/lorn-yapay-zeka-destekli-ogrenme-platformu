import crypto from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import {
  AppError,
  assertNotebookReadAccess,
  requireAuth,
} from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import {
  studioArtifactTypeSchema,
  validateStudioPayloadByType,
  type StudioArtifactType,
  type StudioFlashcardDeckOutput,
  type StudioOutputUnion,
} from "@/server/ai/schemas/studio";
import { synthesizeStudioOutput } from "@/server/ai/studio-generator";

export const generateStudioRequestSchema = z
  .object({
    notebookId: z.string().min(1),
    artifactType: studioArtifactTypeSchema,
  })
  .strict();

export interface StudioArtifactItem {
  id: string;
  artifactType: StudioArtifactType;
  title: string;
  linkedSetId: string | null;
  targetUrl: string | null;
  payload: StudioOutputUnion;
  createdAt: string;
}

const ARTIFACT_TYPE_LABELS: Record<StudioArtifactType, string> = {
  FLASHCARDS: "Bilgi Kartı Seti",
  TEST: "Değerlendirme Sınavı",
  AUDIO_OVERVIEW: "Sesli Özet",
  SLIDE_DECK: "Slayt Sunusu",
  VIDEO_OVERVIEW: "Videolu Özet",
  MIND_MAP: "Zihin Haritası",
  REPORT: "Çalışma Raporu",
  INFOGRAPHIC: "İnfografik",
};

function computeTargetUrl(artifactType: StudioArtifactType, linkedSetId: string | null): string | null {
  if (!linkedSetId) return null;
  if (artifactType === "FLASHCARDS") return `/sets/${linkedSetId}/study`;
  if (artifactType === "TEST") return `/sets/${linkedSetId}/test`;
  return null;
}

function deriveArtifactTitle(
  artifactType: StudioArtifactType,
  notebookTitle: string,
  payload: StudioOutputUnion,
): string {
  if ("deckTitle" in payload) return payload.deckTitle;
  if ("reportTitle" in payload) return payload.reportTitle;
  if ("headline" in payload) return payload.headline;
  if ("rootTopic" in payload) return `${payload.rootTopic} — Zihin Haritası`;
  if ("title" in payload) return payload.title;
  return `${notebookTitle} — ${ARTIFACT_TYPE_LABELS[artifactType]}`;
}

export async function generateStudioArtifactForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
): Promise<{ artifact: StudioArtifactItem; reusedFromHistory: boolean }> {
  const actor = await requireAuth(actorOverride);
  const parsed = generateStudioRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz Studio üretim isteği.");
  }

  const rate = checkRateLimit(`studio:${actor.id}`, 20, 60_000);
  if (!rate.allowed) {
    throw new AppError(429, "RATE_LIMITED", "Çok sık Studio üretim isteği gönderildi.");
  }

  const { notebookId, artifactType } = parsed.data;
  const notebook = await assertNotebookReadAccess(notebookId, actor);

  const selectedSources = await db.notebookSource.findMany({
    where: { notebookId, isSelected: true },
    orderBy: { id: "asc" },
    select: { id: true, contentHash: true },
  });

  if (selectedSources.length === 0) {
    throw new AppError(
      400,
      "NO_SELECTED_SOURCES",
      "Studio üretimi için sol panelden en az bir PDF veya metin kaynağı seçmelisiniz.",
    );
  }

  const sourceFingerprint = selectedSources.map((s) => `${s.id}:${s.contentHash}`).join("|");
  const sourceHash = crypto
    .createHash("sha256")
    .update(`${artifactType}::${sourceFingerprint}`)
    .digest("hex");

  // Aynı kaynak seçimiyle üretilmiş Studio kaydı varsa token harcamadan anında döndür
  const existing = await db.studioArtifact.findFirst({
    where: {
      notebookId,
      userId: actor.id,
      artifactType,
      sourceHash,
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      artifactType: true,
      title: true,
      contentJson: true,
      linkedSetId: true,
      createdAt: true,
    },
  });

  if (existing) {
    const validated = validateStudioPayloadByType(
      artifactType,
      JSON.parse(existing.contentJson),
    );
    return {
      reusedFromHistory: true,
      artifact: {
        id: existing.id,
        artifactType,
        title: existing.title,
        linkedSetId: existing.linkedSetId,
        targetUrl: computeTargetUrl(artifactType, existing.linkedSetId),
        payload: validated,
        createdAt: existing.createdAt.toISOString(),
      },
    };
  }

  const chunks = await retrieveSelectedNotebookChunks({
    notebookId,
    topK: 10,
  });

  const payload = await synthesizeStudioOutput({
    userId: actor.id,
    artifactType,
    notebookTitle: notebook.title,
    chunks,
  });

  const title = deriveArtifactTitle(artifactType, notebook.title, payload);

  const saved = await db.$transaction(async (tx) => {
    let linkedSetId: string | null = null;

    // Studio -> Quizlet (SM-2 Bilgi Kartları & 4 Soru Tipli Sınav) Doğrudan Veritabanı Köprüsü
    if (artifactType === "FLASHCARDS" || artifactType === "TEST") {
      const deckPayload = payload as StudioFlashcardDeckOutput;
      const nbRecord = await tx.notebook.findUnique({
        where: { id: notebookId },
        select: { folderId: true, classId: true, visibility: true },
      });

      const createdSet = await tx.studySet.create({
        data: {
          ownerId: actor.id,
          folderId: nbRecord?.folderId ?? null,
          classId: nbRecord?.classId ?? null,
          sourceNotebookId: notebookId,
          title: deckPayload.deckTitle,
          description: deckPayload.deckDescription,
          visibility: nbRecord?.visibility ?? "PRIVATE",
        },
        select: { id: true },
      });

      await tx.flashcard.createMany({
        data: deckPayload.cards.map((card, idx) => ({
          setId: createdSet.id,
          position: idx,
          term: card.term,
          definition: card.definition,
          hint: card.hint || card.sourceRef,
          sourcePageRef: card.sourceRef,
        })),
      });

      linkedSetId = createdSet.id;
    }

    return tx.studioArtifact.create({
      data: {
        notebookId,
        userId: actor.id,
        artifactType,
        title,
        contentJson: JSON.stringify(payload),
        linkedSetId,
        sourceHash,
      },
      select: {
        id: true,
        artifactType: true,
        title: true,
        linkedSetId: true,
        createdAt: true,
      },
    });
  });

  return {
    reusedFromHistory: false,
    artifact: {
      id: saved.id,
      artifactType,
      title: saved.title,
      linkedSetId: saved.linkedSetId,
      targetUrl: computeTargetUrl(artifactType, saved.linkedSetId),
      payload,
      createdAt: saved.createdAt.toISOString(),
    },
  };
}

export async function listNotebookStudioArtifacts(
  notebookId: string,
  actor: AuthenticatedActor | null,
): Promise<StudioArtifactItem[]> {
  await assertNotebookReadAccess(notebookId, actor);

  const rows = await db.studioArtifact.findMany({
    where: { notebookId },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      id: true,
      artifactType: true,
      title: true,
      contentJson: true,
      linkedSetId: true,
      createdAt: true,
    },
  });

  const out: StudioArtifactItem[] = [];
  for (const row of rows) {
    try {
      const aType = row.artifactType as StudioArtifactType;
      const payload = validateStudioPayloadByType(aType, JSON.parse(row.contentJson));
      out.push({
        id: row.id,
        artifactType: aType,
        title: row.title,
        linkedSetId: row.linkedSetId,
        targetUrl: computeTargetUrl(aType, row.linkedSetId),
        payload,
        createdAt: row.createdAt.toISOString(),
      });
    } catch {
      // Eski/geçersiz şemalı kayıtları güvenle atla
    }
  }
  return out;
}

