import { artifactKey, matchesArtifact } from "./artifact-key";
import { assessment } from "@/server/ai/assessment";
import type { Note } from "@/server/ai/reading";
import { courseConcepts } from "@/server/ai/course";
import { exampleFor } from "@/server/ai/study-material";
import type { Proof } from "./evidence";
import { sanitizeUntrustedChunkText } from "@/server/ai/prompts/notebook";
import crypto from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, assertNotebookReadAccess, requireAuth } from "@/server/auth/guards";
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
    difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
    count: z.number().int().min(2).max(40).default(10),
  })
  .strict();

export interface StudioArtifactItem {
  proofs?: Proof[];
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

function computeTargetUrl(
  artifactType: StudioArtifactType,
  linkedSetId: string | null,
): string | null {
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
): Promise<{ artifact: StudioArtifactItem; reusedFromHistory: boolean; production?: string }> {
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
  const { difficulty, count } = parsed.data;
  const sourceHash = artifactKey(artifactType, sourceFingerprint, { difficulty, count });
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
      evidenceJson: true,
      linkedSetId: true,
      createdAt: true,
    },
  });

  if (existing) {
    const validated = validateStudioPayloadByType(artifactType, JSON.parse(existing.contentJson));
    return {
      reusedFromHistory: true,
      artifact: {
        id: existing.id,
        artifactType,
        title: existing.title,
        linkedSetId: existing.linkedSetId,
        targetUrl: computeTargetUrl(artifactType, existing.linkedSetId),
        payload: validated,
        proofs: JSON.parse(existing.evidenceJson ?? "[]"),
        createdAt: existing.createdAt.toISOString(),
      },
    };
  }

  const chunks = await retrieveSelectedNotebookChunks({
    notebookId,
    whole: true,
  });

  let production = "";
  const used: Note[] = [];
  let payload = await synthesizeStudioOutput({
    collect: (p) => {
      if (!used.includes(p)) used.push(p);
    },
    onProduction: (label) => {
      production = label;
    },
    userId: actor.id,
    artifactType,
    notebookTitle: notebook.title,
    chunks,
  });

  const proofs: Proof[] = [];
  if (artifactType !== "FLASHCARDS" && artifactType !== "TEST") {
    for (const { c, definition, title } of used) {
      proofs.push({
        chunkId: c.chunkId,
        version: c.version,
        sourceId: c.sourceId,
        pageNumber: c.pageNumber,
        sourceTitle: c.sourceTitle,
        pdf: c.pdf,
        excerpt: definition,
        label: title,
      });
    }
  }
  if (artifactType === "FLASHCARDS" || artifactType === "TEST") {
    const deck = payload as StudioFlashcardDeckOutput;
    const cards: StudioFlashcardDeckOutput["cards"] = [];
    const seen = new Set<string>();
    const clean = (text: string) =>
      sanitizeUntrustedChunkText(text)
        .normalize("NFKC")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
    const concepts = courseConcepts(chunks);
    const approved: Note[] = [];
    function add(term: string, definition: string, note?: Note) {
      term = clean(term);
      definition = clean(definition);
      const key = (note?.c.sourceId ?? "") + "|" + term.toLocaleLowerCase("tr");
      if (
        !term ||
        definition.length < 8 ||
        seen.has(key) ||
        cards.length >= 40 ||
        /^[{}"\[\]]|^hafta(?:\s+\d+)?$|^teknik kavram|^ders$/iu.test(term) ||
        definition.toLocaleLowerCase("tr") === term.toLocaleLowerCase("tr")
      )
        return;
      const c = chunks.find(
        (x) =>
          (!note || x.chunkId === note.c.chunkId) &&
          clean(x.content).includes(definition) &&
          (!!note ||
            clean(x.content).toLocaleLowerCase("tr").includes(term.toLocaleLowerCase("tr"))),
      );
      if (!c) return;
      const sourceRef = c.sourceTitle.slice(0, 145) + (c.pdf ? " · s." + c.pageNumber : "");
      const page = concepts.find((p) => p.c.chunkId === c.chunkId && clean(p.title) === term);
      const original = page
        ? ([exampleFor(page), page.why]
            .map(clean)
            .find(
              (s) =>
                s.length >= 8 &&
                s.length <= 260 &&
                s !== definition &&
                clean(c.content).includes(s),
            ) ?? "")
        : "";
      const hint =
        original ||
        note?.why?.slice(0, 260) ||
        "Sayfa " + c.pageNumber + " · " + definition.split(/\s+/).slice(-5).join(" ");
      approved.push({
        ...note,
        c,
        title: term,
        definition,
        example: note?.example ?? "",
        why: note?.why ?? "",
      });
      seen.add(key);
      cards.push({ term, definition, hint, sourceRef });
      proofs.push({
        chunkId: c.chunkId,
        version: c.version,
        sourceId: c.sourceId,
        pageNumber: c.pageNumber,
        sourceTitle: c.sourceTitle,
        pdf: c.pdf,
        excerpt: definition,
      });
    }
    for (const [i, card] of deck.cards.entries()) add(card.term, card.definition, used[i]);
    if (cards.length < 2)
      for (const c of chunks) {
        for (const line of clean(c.content).split(/(?<=[.!?])\s+/)) {
          const words = line.split(" ");
          if (words.length >= 4) add(words.slice(0, 2).join(" ").slice(0, 100), line.slice(0, 420));
        }
      }
    if (cards.length < 2)
      throw new AppError(
        400,
        "NO_PROOF",
        "Kaynakta en az iki ayrı kartı doğrulayamadım. Daha ayrıntılı bir kaynak ekleyin.",
      );
    const unique = approved.filter(
      (p, i) =>
        approved.findIndex(
          (q) => q.definition.toLocaleLowerCase("tr") === p.definition.toLocaleLowerCase("tr"),
        ) === i,
    );
    if (artifactType === "TEST" && unique.length < 2)
      throw new AppError(
        400,
        "NO_PROOF",
        "Farklı seçenekler için en az iki ayrı kaynak ifadesi gerekli.",
      );
    const exam = artifactType === "TEST" ? assessment(unique, { difficulty, count }) : undefined;
    if (exam) {
      const chosen = exam.selected.map((n) => approved.indexOf(n));
      const p = chosen.map((i) => proofs[i]!),
        c = chosen.map((i) => cards[i]!);
      proofs.splice(0, proofs.length, ...p);
      cards.splice(0, cards.length, ...c);
    }
    payload = {
      ...deck,
      assessment: exam?.assessment,
      cards,
      deckDescription: exam
        ? cards.length +
          " soruluk kaynaklı alıştırma. Yanıtından sonra gerekçeyi ve sayfayı incele."
        : cards.length +
          " kartın kaynak eşleşmesini ve anlamını kontrol edin. Onayladığınız kartlar özel setinize eklenecek.",
    };
  }
  payload = validateStudioPayloadByType(artifactType, payload);
  const title = deriveArtifactTitle(artifactType, notebook.title, payload);
  const saved = await db.$transaction(async (tx) => {
    const linkedSetId = null;
    return tx.studioArtifact.create({
      data: {
        notebookId,
        userId: actor.id,
        artifactType,
        title,
        contentJson: JSON.stringify(payload),
        evidenceJson: JSON.stringify(proofs),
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
    production,
    artifact: {
      id: saved.id,
      artifactType,
      title: saved.title,
      linkedSetId: saved.linkedSetId,
      targetUrl: computeTargetUrl(artifactType, saved.linkedSetId),
      payload,
      proofs,
      createdAt: saved.createdAt.toISOString(),
    },
  };
}

export async function listNotebookStudioArtifacts(
  notebookId: string,
  actor: AuthenticatedActor | null,
  before?: string,
): Promise<StudioArtifactItem[]> {
  await assertNotebookReadAccess(notebookId, actor);

  const rows = await db.studioArtifact.findMany({
    where: { notebookId, userId: actor?.id ?? "", artifactType: { notIn: ["PRACTICE", "RUBRIC"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    take: 25,
    select: {
      id: true,
      artifactType: true,
      title: true,
      contentJson: true,
      evidenceJson: true,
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
        proofs: JSON.parse(row.evidenceJson ?? "[]"),
        createdAt: row.createdAt.toISOString(),
      });
    } catch {
      // Eski/geçersiz şemalı kayıtları güvenle atla
    }
  }
  return out;
}

export async function approveDeck(
  id: string,
  indices: number[],
  override?: AuthenticatedActor,
  rawPairs: unknown = [],
) {
  const pairs = z
    .array(
      z
        .object({
          index: z.number().int().nonnegative(),
          question: z.string().trim().min(5).max(500),
          expected: z.string().trim().min(1).max(500),
        })
        .strict(),
    )
    .max(40)
    .safeParse(rawPairs);
  if (!pairs.success)
    throw new AppError(400, "PAIR", "Kontrol sorusunu ve kısa yanıtını birlikte girin.");
  const actor = await requireAuth(override);
  if (
    typeof id !== "string" ||
    !z.array(z.number().int().nonnegative()).min(1).max(40).safeParse(indices).success ||
    new Set(indices).size !== indices.length
  )
    throw new AppError(400, "INVALID", "En az bir kart seçin.");
  const draft = await db.studioArtifact.findFirst({
    where: { id, userId: actor.id, artifactType: { in: ["FLASHCARDS", "TEST"] } },
  });
  if (!draft) throw new AppError(404, "MISSING", "Taslak bulunamadı.");
  const notebookId = draft.notebookId;
  await assertNotebookReadAccess(notebookId, actor);
  return db.$transaction(async (tx) => {
    // Serialize approvals before checking whether another tab has already committed.
    const locked = await tx.studioArtifact.update({ where: { id }, data: { title: draft.title } });
    if (locked.linkedSetId) return locked.linkedSetId;
    const selected = await tx.notebookSource.findMany({
      where: { notebookId, isSelected: true },
      orderBy: { id: "asc" },
    });
    const fingerprint = selected.map((s) => s.id + ":" + s.contentHash).join("|");
    const hash = crypto
      .createHash("sha256")
      .update("v3.4::" + draft.artifactType + "::" + fingerprint)
      .digest("hex");
    const stale = () => new AppError(409, "STALE", "Kaynak değişti. Taslağı yeniden oluşturun.");

    const proofs: Proof[] = JSON.parse(draft.evidenceJson ?? "[]");
    const deck = validateStudioPayloadByType(
      draft.artifactType as StudioArtifactType,
      JSON.parse(draft.contentJson),
    ) as StudioFlashcardDeckOutput;
    if (
      hash !== draft.sourceHash &&
      !matchesArtifact(draft.sourceHash, draft.artifactType, fingerprint, deck.assessment)
    )
      throw stale();
    const chunks = await tx.sourceChunk.findMany({
      where: { notebookId, id: { in: proofs.map((p) => p.chunkId) } },
    });
    const cards = indices.map((i, position) => {
      const p = proofs[i],
        card = deck.cards[i];
      if (
        !p ||
        !card ||
        !selected.some((s) => s.id === p.sourceId && s.contentHash === p.version) ||
        p.excerpt !== card.definition ||
        !chunks.some(
          (c) =>
            c.id === p.chunkId &&
            c.sourceId === p.sourceId &&
            c.pageNumber === p.pageNumber &&
            sanitizeUntrustedChunkText(c.content)
              .normalize("NFKC")
              .replace(/<[^>]+>/g, "")
              .replace(/\s+/g, " ")
              .includes(p.excerpt),
        )
      )
        throw stale();
      const pair = pairs.data.find((entry) => entry.index === i);
      if (
        pair &&
        [card.term, card.definition].some(
          (text) => text.trim().toLocaleLowerCase("tr") === pair.question.toLocaleLowerCase("tr"),
        )
      )
        throw new AppError(400, "PAIR", "Kontrol sorusu kartın iki yüzünden de farklı olmalı.");
      return {
        alternateJson: pair
          ? JSON.stringify({ question: pair.question, expected: pair.expected })
          : null,
        position,
        term: card.term,
        definition: card.definition,
        hint: card.hint,
        sourcePageRef: card.sourceRef,
        evidenceJson: JSON.stringify(p),
      };
    });
    const set = await tx.studySet.create({
      data: {
        ownerId: actor.id,
        sourceNotebookId: notebookId,
        title: deck.deckTitle,
        visibility: "PRIVATE",
        cards: { create: cards },
      },
    });
    await tx.studioArtifact.update({ where: { id }, data: { linkedSetId: set.id } });
    return set.id;
  });
}
