"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, CheckCheck, ExternalLink } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/features/social/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

export interface NotificationItemView {
  id: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsViewProps {
  initialItems: NotificationItemView[];
}

type OptimisticAction =
  | { type: "READ_ONE"; id: string }
  | { type: "READ_ALL" };

export function NotificationsView({ initialItems }: NotificationsViewProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [, startTransition] = React.useTransition();

  const [optimisticItems, applyOptimistic] = React.useOptimistic(
    initialItems,
    (state: NotificationItemView[], action: OptimisticAction) => {
      if (action.type === "READ_ALL") {
        return state.map((item) => ({ ...item, isRead: true }));
      }
      return state.map((item) =>
        item.id === action.id ? { ...item, isRead: true } : item,
      );
    },
  );

  const unreadCount = optimisticItems.filter((n) => !n.isRead).length;

  function handleMarkOne(id: string) {
    startTransition(async () => {
      applyOptimistic({ type: "READ_ONE", id });
      const res = await markNotificationReadAction({ id });
      if (!res.ok) {
        notify(res.error ?? "Bildirim güncellenemedi.", "error");
        return;
      }
      router.refresh();
    });
  }

  function handleMarkAll() {
    startTransition(async () => {
      applyOptimistic({ type: "READ_ALL" });
      const res = await markAllNotificationsReadAction();
      if (!res.ok) {
        notify(res.error ?? "Bildirimler güncellenemedi.", "error");
        return;
      }
      notify("Tüm bildirimler okundu olarak işaretlendi.", "success");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Bell className="h-7 w-7 text-accent" />
            <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
              {tr.social.notificationsHeading}
            </h1>
            {unreadCount > 0 ? (
              <Badge variant="accent">{unreadCount} yeni</Badge>
            ) : null}
          </div>
          <p className="text-sm text-ink-muted">{tr.social.notificationsSubtitle}</p>
        </div>

        {unreadCount > 0 ? (
          <Button variant="secondary" size="sm" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" />
            {tr.social.markAllReadBtn}
          </Button>
        ) : null}
      </div>

      {optimisticItems.length === 0 ? (
        <Card className="p-10 text-center">
          <Bell className="mx-auto h-10 w-10 text-accent" />
          <p className="mt-3 text-sm font-medium text-ink-muted">
            {tr.social.emptyNotifications}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {optimisticItems.map((item) => (
            <Card
              key={item.id}
              className={`p-4 transition-colors ${
                item.isRead ? "opacity-75" : "border-accent/50 bg-surface-elevated"
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.isRead ? (
                      <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    ) : null}
                    <h2 className="text-sm font-bold text-ink">{item.title}</h2>
                  </div>
                  <p className="text-sm text-ink-muted">{item.body}</p>
                  <p className="text-[11px] text-ink-muted">
                    {new Date(item.createdAt).toLocaleString("tr-TR")}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.linkUrl ? (
                    <Link href={item.linkUrl}>
                      <Button variant="secondary" size="sm">
                        <ExternalLink className="h-3.5 w-3.5" />
                        İncele
                      </Button>
                    </Link>
                  ) : null}
                  {!item.isRead ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkOne(item.id)}
                    >
                      <Check className="h-4 w-4" />
                      Okundu
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

