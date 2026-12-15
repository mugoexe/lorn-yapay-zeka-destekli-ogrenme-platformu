import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { listNotificationsForUser } from "@/features/social/notifications-service";
import { NotificationsView } from "@/features/social/notifications-view";

export default async function NotificationsPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  const { items } = await listNotificationsForUser(actor);
  const serialized = items.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    linkUrl: n.linkUrl,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  return <NotificationsView initialItems={serialized} />;
}

