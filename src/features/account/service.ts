import fs from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth } from "@/server/auth/guards";
import {
  encryptUserSecret,
  maskApiKeyHint,
  validateAiBaseUrl,
} from "@/server/security/secret-vault";
import {
  listLocalOllamaModels,
  resolveUserAiConfig,
  testAiConfigConnectivity,
} from "@/server/ai/runtime-client";
import {
  deleteAccountKvkkSchema,
  updateAiSettingsSchema,
  updateProfileSchema,
} from "@/features/account/schemas";

export async function getUserAccountSettings(actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);

  const user = await db.user.findUnique({
    where: { id: actor.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      dailyStreak: true,
      lastStudyAt: true,
      aiDailyLimit: true,
      aiProviderPref: true,
      aiModelPref: true,
      aiBaseUrl: true,
      aiKeyHint: true,
      createdAt: true,
      _count: {
        select: {
          folders: true,
          studySets: true,
          notebooks: true,
          studyProgress: true,
          testAttempts: true,
          gameScores: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "Kullanıcı profili bulunamadı.");
  }

  return user;
}

export async function updateUserProfile(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz profil verisi.",
    );
  }

  return db.user.update({
    where: { id: actor.id },
    data: { name: parsed.data.name },
    select: { id: true, name: true, email: true, role: true },
  });
}

export async function updateUserAiProviderSettings(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = updateAiSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz AI sağlayıcı ayarı.",
    );
  }

  const { provider, model, baseUrl, apiKey, clearSavedKey } = parsed.data;

  const existing = await db.user.findUnique({
    where: { id: actor.id },
    select: { aiApiKeyEnc: true, aiKeyHint: true },
  });

  let normalizedUrl: string | null = null;
  if (provider === "OLLAMA") {
    normalizedUrl = validateAiBaseUrl(baseUrl || "http://127.0.0.1:11434", "OLLAMA");
  } else if (provider === "OPENAI_COMPAT") {
    normalizedUrl = validateAiBaseUrl(baseUrl || "https://api.openai.com/v1", "OPENAI_COMPAT");
  }

  let nextKeyEnc = existing?.aiApiKeyEnc ?? null;
  let nextKeyHint = existing?.aiKeyHint ?? null;

  if (clearSavedKey || provider === "SYSTEM" || provider === "OLLAMA") {
    if (clearSavedKey) {
      nextKeyEnc = null;
      nextKeyHint = null;
    }
  }
  if (apiKey.length > 0) {
    if (apiKey.length < 10) {
      throw new AppError(400, "SHORT_API_KEY", "API anahtarı en az 10 karakter olmalıdır.");
    }
    nextKeyEnc = encryptUserSecret(apiKey);
    nextKeyHint = maskApiKeyHint(apiKey);
  }

  if (provider === "GEMINI_BYOK" && !nextKeyEnc) {
    throw new AppError(
      400,
      "API_KEY_REQUIRED",
      "Gemini BYOK modu için geçerli bir Gemini API anahtarı girmelisiniz.",
    );
  }

  const updated = await db.user.update({
    where: { id: actor.id },
    data: {
      aiProviderPref: provider,
      aiModelPref: model || null,
      aiBaseUrl: normalizedUrl,
      aiApiKeyEnc: nextKeyEnc,
      aiKeyHint: nextKeyHint,
    },
    select: {
      aiProviderPref: true,
      aiModelPref: true,
      aiBaseUrl: true,
      aiKeyHint: true,
    },
  });

  return updated;
}

export async function discoverLocalOllamaModelsForUser(
  rawBaseUrl?: string,
  actorOverride?: AuthenticatedActor,
) {
  await requireAuth(actorOverride);
  return listLocalOllamaModels(rawBaseUrl || "http://127.0.0.1:11434");
}

export async function verifyUserAiProviderSettings(actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const cfg = await resolveUserAiConfig(actor.id);
  try {
    return await testAiConfigConnectivity(cfg);
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Bağlantı kurulamadı.";
    throw new AppError(502, "AI_CONNECTION_FAILED", `AI bağlantı testi başarısız: ${detail}`);
  }
}

export async function exportUserKvkkData(actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);

  const [
    profile,
    folders,
    memberships,
    studySets,
    sm2StudyProgress,
    testAttempts,
    gameScores,
    notebooks,
    notifications,
  ] = await Promise.all([
    db.user.findUnique({
      where: { id: actor.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        dailyStreak: true,
        lastStudyAt: true,
        aiDailyLimit: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.folder.findMany({
      where: { ownerId: actor.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        isPinned: true,
        createdAt: true,
      },
    }),
    db.classMember.findMany({
      where: { userId: actor.id },
      select: {
        role: true,
        joinedAt: true,
        classGroup: { select: { id: true, name: true, isStudyGroup: true } },
      },
    }),
    db.studySet.findMany({
      where: { ownerId: actor.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        visibility: true,
        createdAt: true,
        cards: {
          orderBy: { position: "asc" },
          select: {
            position: true,
            term: true,
            definition: true,
            hint: true,
            sourcePageRef: true,
          },
        },
      },
    }),
    db.studyProgress.findMany({
      where: { userId: actor.id },
      select: {
        cardId: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        lastRating: true,
        nextReviewAt: true,
        updatedAt: true,
      },
    }),
    db.testAttempt.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        setId: true,
        totalQuestions: true,
        correctCount: true,
        dontKnowCount: true,
        scorePercent: true,
        createdAt: true,
      },
    }),
    db.gameScore.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        setId: true,
        mode: true,
        score: true,
        durationMs: true,
        createdAt: true,
      },
    }),
    db.notebook.findMany({
      where: { ownerId: actor.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        visibility: true,
        createdAt: true,
        sources: {
          select: {
            id: true,
            title: true,
            sourceType: true,
            pageCount: true,
            byteSize: true,
            createdAt: true,
          },
        },
        messages: {
          where: { OR: [{ actorId: actor.id }, { actorId: null }] },
          orderBy: { createdAt: "asc" },
          select: {
            role: true,
            content: true,
            isSavedNote: true,
            createdAt: true,
          },
        },
      },
    }),
    db.notification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        title: true,
        body: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);

  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Kullanıcı bulunamadı.");
  }

  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "KVKK_DATA_EXPORT",
      targetType: "USER",
      targetId: actor.id,
    },
  });

  return {
    platform: "LORN — Yapay Zekâ Destekli Öğrenme ve Kaynak Sentez Platformu",
    kvkkLawReference: "6698 Sayılı Kişisel Verilerin Korunması Kanunu — Veri Taşınabilirliği",
    exportedAt: new Date().toISOString(),
    profile,
    folders,
    classMemberships: memberships,
    studySets,
    sm2StudyProgress,
    rechecks: await db.recheck.findMany({
      where: { userId: actor.id },
      select: {
        cardId: true,
        kind: true,
        dueAt: true,
        expiresAt: true,
        answeredAt: true,
        hinted: true,
        status: true,
      },
    }),
    reviewEvents: await db.reviewEvent.findMany({ where: { userId: actor.id } }),
    mistakes: await db.mistake.findMany({ where: { userId: actor.id } }),
    reviewDays: await db.reviewDay.findMany({
      where: { userId: actor.id },
      select: { day: true, count: true },
      orderBy: { day: "asc" },
    }),
    testAttempts,
    gameScores,
    notebooks,
    notePages: await db.notePage.findMany({
      where: { ownerId: actor.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        parentId: true,
        title: true,
        icon: true,
        isPinned: true,
        isArchived: true,
        createdAt: true,
        updatedAt: true,
        blocks: {
          orderBy: { orderKey: "asc" },
          select: {
            type: true,
            content: true,
            propsJson: true,
          },
        },
      },
    }),
    notifications,
  };
}

export async function deleteUserAccountKvkk(rawInput: unknown, actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const parsed = deleteAccountKvkkSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz hesap silme onayı.",
    );
  }

  const uploadedSources = await db.notebookSource.findMany({
    where: {
      notebook: { ownerId: actor.id },
      storagePath: { not: null },
    },
    select: { storagePath: true },
  });

  const safeRoot = path.resolve(
    process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
    "uploads",
  );
  for (const src of uploadedSources) {
    if (!src.storagePath) continue;
    const candidate = path.resolve(safeRoot, src.storagePath);
    if (candidate.startsWith(safeRoot + path.sep)) {
      try {
        await fs.unlink(candidate);
      } catch {
        // Dosya zaten temizlenmişse yoksay
      }
    }
  }

  const safeNoteMediaDir = path.resolve(
    process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
    "note-media",
    actor.id,
  );
  const noteMediaBase = path.resolve(
    process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
    "note-media",
  );
  if (safeNoteMediaDir.startsWith(noteMediaBase + path.sep)) {
    try {
      await fs.rm(safeNoteMediaDir, { recursive: true, force: true });
    } catch {
      // Dizin yoksa yoksay
    }
  }

  await db.$transaction([
    db.auditLog.create({
      data: {
        actorId: null,
        action: "KVKK_ACCOUNT_DELETED",
        targetType: "USER",
        targetId: actor.id,
        metadataJson: JSON.stringify({ deletedAt: new Date().toISOString() }),
      },
    }),
    db.user.delete({
      where: { id: actor.id },
    }),
  ]);

  return { deletedUserId: actor.id };
}
