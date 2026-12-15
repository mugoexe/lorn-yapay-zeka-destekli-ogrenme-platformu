import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth } from "@/server/auth/guards";
import { notificationIdSchema } from "@/features/social/schemas";

export interface NotificationPayload {
  title: string;
  body: string;
  linkUrl?: string | null;
}

export async function createNotificationForUsers(
  userIds: readonly string[],
  payload: NotificationPayload,
): Promise<number> {
  const uniqueIds = Array.from(new Set(userIds.filter((id) => id.trim().length > 0)));
  if (uniqueIds.length === 0) return 0;

  const result = await db.notification.createMany({
    data: uniqueIds.map((userId) => ({
      userId,
      title: payload.title,
      body: payload.body,
      linkUrl: payload.linkUrl ?? null,
    })),
  });

  return result.count;
}

export async function getUnreadNotificationCount(
  actor: AuthenticatedActor | null,
): Promise<number> {
  if (!actor) return 0;
  return db.notification.count({
    where: { userId: actor.id, isRead: false },
  });
}

export async function syncSm2DueReminderNotification(
  actor: AuthenticatedActor,
  now: Date = new Date(),
): Promise<void> {
  const startOfDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const [dueCount, existingToday] = await Promise.all([
    db.studyProgress.count({
      where: {
        userId: actor.id,
        nextReviewAt: { lte: now },
      },
    }),
    db.notification.findFirst({
      where: {
        userId: actor.id,
        title: "SM-2 Günlük Tekrar Zamanı",
        createdAt: { gte: startOfDay },
      },
      select: { id: true },
    }),
  ]);

  if (dueCount > 0 && !existingToday) {
    await db.notification.create({
      data: {
        userId: actor.id,
        title: "SM-2 Günlük Tekrar Zamanı",
        body: `Bugün tekrar edilmesi gereken ${dueCount} bilgi kartınız var. Serinizi korumak için hemen başlayın!`,
        linkUrl: "/library",
      },
    });
  }
}

export async function listNotificationsForUser(actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  await syncSm2DueReminderNotification(actor);

  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        body: true,
        linkUrl: true,
        isRead: true,
        createdAt: true,
      },
    }),
    db.notification.count({
      where: { userId: actor.id, isRead: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationReadForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
) {
  const actor = await requireAuth(actorOverride);
  const parsed = notificationIdSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz bildirim kimliği.");
  }

  const notif = await db.notification.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, userId: true },
  });

  if (!notif || notif.userId !== actor.id) {
    throw new AppError(404, "NOT_FOUND", "Bildirim bulunamadı.");
  }

  return db.notification.update({
    where: { id: notif.id },
    data: { isRead: true },
    select: { id: true, isRead: true },
  });
}

export async function markAllNotificationsReadForUser(actorOverride?: AuthenticatedActor) {
  const actor = await requireAuth(actorOverride);
  const res = await db.notification.updateMany({
    where: { userId: actor.id, isRead: false },
    data: { isRead: true },
  });
  return { updatedCount: res.count };
}

