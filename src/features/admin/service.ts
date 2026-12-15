import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireRole } from "@/server/auth/guards";
import {
  adminModerateResourceSchema,
  adminUpdateUserSchema,
} from "@/features/admin/schemas";
import { createNotificationForUsers } from "@/features/social/notifications-service";

export async function getAdminDashboardData(actorOverride?: AuthenticatedActor) {
  await requireRole(["ADMIN"], actorOverride);

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  const [users, publicSets, publicNotebooks, recentAiLogs, todayAiAgg, todayCacheHits, auditLogs] =
    await Promise.all([
      db.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          aiDailyLimit: true,
          dailyStreak: true,
          createdAt: true,
          _count: {
            select: {
              studySets: true,
              notebooks: true,
              aiUsageLogs: true,
            },
          },
        },
      }),
      db.studySet.findMany({
        where: { visibility: "PUBLIC" },
        orderBy: { updatedAt: "desc" },
        take: 30,
        select: {
          id: true,
          title: true,
          description: true,
          updatedAt: true,
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { cards: true } },
        },
      }),
      db.notebook.findMany({
        where: { visibility: "PUBLIC" },
        orderBy: { updatedAt: "desc" },
        take: 30,
        select: {
          id: true,
          title: true,
          description: true,
          updatedAt: true,
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { sources: true } },
        },
      }),
      db.aiUsageLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          feature: true,
          model: true,
          promptTokens: true,
          completionTokens: true,
          cacheHit: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
      }),
      db.aiUsageLog.aggregate({
        where: { createdAt: { gte: startOfToday } },
        _count: { _all: true },
        _sum: { promptTokens: true, completionTokens: true },
      }),
      db.aiUsageLog.count({
        where: { createdAt: { gte: startOfToday }, cacheHit: true },
      }),
      db.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          action: true,
          targetType: true,
          targetId: true,
          metadataJson: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
        },
      }),
    ]);

  return {
    users,
    publicSets,
    publicNotebooks,
    aiStats: {
      todayRequests: todayAiAgg._count._all,
      todayCacheHits,
      todayPromptTokens: todayAiAgg._sum.promptTokens ?? 0,
      todayCompletionTokens: todayAiAgg._sum.completionTokens ?? 0,
      recentLogs: recentAiLogs,
    },
    auditLogs,
  };
}

export async function updateUserRoleAndQuotaByAdmin(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const admin = await requireRole(["ADMIN"], actorOverride);
  const parsed = adminUpdateUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz kullanıcı güncelleme verisi.",
    );
  }

  const { userId, role, aiDailyLimit } = parsed.data;
  if (userId === admin.id && role !== "ADMIN") {
    throw new AppError(
      400,
      "SELF_DEMOTE_BLOCKED",
      "Kendi yönetici (ADMIN) yetkinizi kaldıramazsınız.",
    );
  }

  const target = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, aiDailyLimit: true },
  });

  if (!target) {
    throw new AppError(404, "NOT_FOUND", "Kullanıcı bulunamadı.");
  }

  const [updated] = await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: { role, aiDailyLimit },
      select: { id: true, name: true, email: true, role: true, aiDailyLimit: true },
    }),
    db.auditLog.create({
      data: {
        actorId: admin.id,
        action: "ADMIN_UPDATE_USER",
        targetType: "USER",
        targetId: userId,
        metadataJson: JSON.stringify({
          previousRole: target.role,
          newRole: role,
          previousQuota: target.aiDailyLimit,
          newQuota: aiDailyLimit,
        }),
      },
    }),
  ]);

  return updated;
}

export async function moderatePublicResourceByAdmin(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const admin = await requireRole(["ADMIN"], actorOverride);
  const parsed = adminModerateResourceSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz moderasyon isteği.",
    );
  }

  const { resourceType, resourceId, reason } = parsed.data;
  let ownerId = "";
  let title = "";

  if (resourceType === "SET") {
    const set = await db.studySet.findUnique({
      where: { id: resourceId },
      select: { id: true, ownerId: true, title: true },
    });
    if (!set) {
      throw new AppError(404, "NOT_FOUND", "Bilgi kartı seti bulunamadı.");
    }
    ownerId = set.ownerId;
    title = set.title;
    await db.studySet.update({
      where: { id: set.id },
      data: { visibility: "PRIVATE", shareToken: null },
    });
  } else {
    const nb = await db.notebook.findUnique({
      where: { id: resourceId },
      select: { id: true, ownerId: true, title: true },
    });
    if (!nb) {
      throw new AppError(404, "NOT_FOUND", "AI kaynak defteri bulunamadı.");
    }
    ownerId = nb.ownerId;
    title = nb.title;
    await db.notebook.update({
      where: { id: nb.id },
      data: { visibility: "PRIVATE", shareToken: null },
    });
  }

  await db.auditLog.create({
    data: {
      actorId: admin.id,
      action: "ADMIN_MODERATE_CONTENT",
      targetType: resourceType,
      targetId: resourceId,
      metadataJson: JSON.stringify({ title, reason }),
    },
  });

  await createNotificationForUsers([ownerId], {
    title: "İçerik Görünürlüğü Yönetici Tarafından Kısıtlandı",
    body: `"${title}" içeriğiniz moderasyon incelemesi sonucu özel (PRIVATE) konuma alındı. Gerekçe: ${reason}`,
    linkUrl: resourceType === "SET" ? `/sets/${resourceId}` : `/notebooks/${resourceId}`,
  });

  return { moderatedId: resourceId, resourceType };
}

