import { discoverOllama } from "@/server/ai/ollama-discovery";
import fs from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth } from "@/server/auth/guards";
import {
  decryptUserSecret,
  encryptUserSecret,
  maskApiKeyHint,
  validateAiBaseUrl,
} from "@/server/security/secret-vault";
import {
  listLocalOllamaModels,
  resolveAiConfig,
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

async function prepareAiSettings(rawInput: unknown, actor: AuthenticatedActor) {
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
    select: { aiApiKeyEnc: true, aiKeyHint: true, aiProviderPref: true, aiBaseUrl: true },
  });

  let normalizedUrl: string | null = null;
  if (provider === "OLLAMA") {
    normalizedUrl = baseUrl
      ? validateAiBaseUrl(baseUrl, "OLLAMA")
      : (await discoverOllama(undefined, model)).baseUrl;
  } else if (provider === "OPENAI_COMPAT") {
    normalizedUrl = validateAiBaseUrl(baseUrl || "https://api.openai.com/v1", "OPENAI_COMPAT");
  }

  const usesKey = provider === "GEMINI_BYOK" || provider === "OPENAI_COMPAT";
  const newKey = usesKey ? apiKey : "";
  if (newKey && newKey.length < 10)
    throw new AppError(400, "SHORT_API_KEY", "API anahtarı en az 10 karakter olmalıdır.");
  // Do not forward a stored secret to a different provider or endpoint.
  const sameTarget = existing?.aiProviderPref === provider && existing.aiBaseUrl === normalizedUrl;
  const stored = !clearSavedKey && sameTarget && usesKey ? existing?.aiApiKeyEnc : null;
  if (provider === "GEMINI_BYOK" && !newKey && !stored)
    throw new AppError(400, "API_KEY_REQUIRED", "Gemini için API anahtarı girin.");
  return {
    provider,
    model,
    normalizedUrl,
    newKey,
    stored,
    existing,
    clearSavedKey,
    usesKey,
    sameTarget,
  };
}

export async function updateUserAiProviderSettings(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const { provider, model, normalizedUrl, newKey, existing, clearSavedKey, usesKey, sameTarget } =
    await prepareAiSettings(rawInput, actor);
  const keepKey = !clearSavedKey && (!usesKey || sameTarget);
  if (usesKey && !sameTarget && existing?.aiApiKeyEnc && !newKey && !clearSavedKey) {
    throw new AppError(
      400,
      "KEY_SCOPE",
      "Bu servis için yeni bir anahtar girin veya önce kayıtlı anahtarı temizleyin.",
    );
  }
  const nextKeyEnc = newKey
    ? encryptUserSecret(newKey)
    : keepKey
      ? (existing?.aiApiKeyEnc ?? null)
      : null;
  const nextKeyHint = newKey
    ? maskApiKeyHint(newKey)
    : keepKey
      ? (existing?.aiKeyHint ?? null)
      : null;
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
  automatic = true,
  model = "",
) {
  await requireAuth(actorOverride);
  if (
    (rawBaseUrl !== undefined && (typeof rawBaseUrl !== "string" || rawBaseUrl.length > 300)) ||
    typeof model !== "string" ||
    model.length > 120 ||
    typeof automatic !== "boolean"
  )
    throw new AppError(400, "INVALID_AI_URL", "Servis adresi veya model geçersiz.");
  return automatic || !rawBaseUrl?.trim()
    ? discoverOllama(rawBaseUrl, model.trim())
    : listLocalOllamaModels(rawBaseUrl);
}

export async function verifyUserAiProviderSettings(
  actorOverride?: AuthenticatedActor,
  rawInput?: unknown,
) {
  const actor = await requireAuth(actorOverride);
  let cfg;
  if (rawInput === undefined) cfg = await resolveUserAiConfig(actor.id);
  else {
    const { provider, model, normalizedUrl, newKey, stored } = await prepareAiSettings(
      rawInput,
      actor,
    );
    const key = newKey || decryptUserSecret(stored);
    if (provider === "GEMINI_BYOK" && !key)
      throw new AppError(400, "API_KEY_REQUIRED", "Geçerli bir Gemini anahtarı girin.");
    cfg = resolveAiConfig(provider, model, normalizedUrl ?? "", key);
  }
  try {
    const result = await testAiConfigConnectivity(cfg);
    if (result.ok) return result;
  } catch {
    // Provider errors may contain credentials. Only return a local diagnostic.
  }
  throw new AppError(
    502,
    "AI_CONNECTION_FAILED",
    cfg.provider === "OLLAMA"
      ? "Ollama bağlantısı doğrulanamadı. Servis adresini ve seçilen modelin kurulu olduğunu kontrol edin."
      : "Bağlantı doğrulanamadı. Servis, model ve anahtar bilgilerini kontrol edin.",
  );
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
