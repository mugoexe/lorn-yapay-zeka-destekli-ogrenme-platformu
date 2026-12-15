"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Activity, EyeOff, FileSearch, ShieldCheck, Users } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import {
  adminModerateResourceAction,
  adminUpdateUserAction,
} from "@/features/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface AdminDashboardProps {
  currentAdminId: string;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    aiDailyLimit: number;
    dailyStreak: number;
    _count: { studySets: number; notebooks: number; aiUsageLogs: number };
  }>;
  publicSets: Array<{
    id: string;
    title: string;
    owner: { name: string; email: string };
    _count: { cards: number };
  }>;
  publicNotebooks: Array<{
    id: string;
    title: string;
    owner: { name: string; email: string };
    _count: { sources: number };
  }>;
  aiStats: {
    todayRequests: number;
    todayCacheHits: number;
    todayPromptTokens: number;
    todayCompletionTokens: number;
    recentLogs: Array<{
      id: string;
      feature: string;
      model: string;
      promptTokens: number;
      completionTokens: number;
      cacheHit: boolean;
      createdAt: string;
      user: { name: string; email: string };
    }>;
  };
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
    actor: { name: string; email: string } | null;
  }>;
}

export function AdminDashboardView({
  currentAdminId,
  users,
  publicSets,
  publicNotebooks,
  aiStats,
  auditLogs,
}: AdminDashboardProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = React.useState<"users" | "moderation" | "ai" | "audit">("users");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [drafts, setDrafts] = React.useState<
    Record<string, { role: "STUDENT" | "INSTRUCTOR" | "ADMIN"; aiDailyLimit: number }>
  >(() => {
    const map: Record<string, { role: "STUDENT" | "INSTRUCTOR" | "ADMIN"; aiDailyLimit: number }> = {};
    for (const u of users) {
      map[u.id] = {
        role: (u.role as "STUDENT" | "INSTRUCTOR" | "ADMIN") ?? "STUDENT",
        aiDailyLimit: u.aiDailyLimit,
      };
    }
    return map;
  });

  async function handleSaveUser(userId: string) {
    const draft = drafts[userId];
    if (!draft) return;
    setBusyId(userId);
    const res = await adminUpdateUserAction({
      userId,
      role: draft.role,
      aiDailyLimit: draft.aiDailyLimit,
    });
    setBusyId(null);
    if (!res.ok) {
      notify(res.error ?? "Kullanıcı güncellenemedi.", "error");
      return;
    }
    notify("Kullanıcı rolü ve günlük AI kotası güncellendi.", "success");
    router.refresh();
  }

  async function handleModerate(resourceType: "SET" | "NOTEBOOK", resourceId: string) {
    setBusyId(resourceId);
    const res = await adminModerateResourceAction({
      resourceType,
      resourceId,
      reason: "Topluluk kuralları ve içerik kalite denetimi kapsamında yayından kaldırıldı.",
    });
    setBusyId(null);
    if (!res.ok) {
      notify(res.error ?? "Moderasyon başarısız.", "error");
      return;
    }
    notify("İçerik özel (PRIVATE) konuma alındı ve sahibine bildirildi.", "success");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-7 w-7 text-accent" />
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{tr.admin.heading}</h1>
        </div>
        <p className="text-sm text-ink-muted">{tr.admin.subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-muted">Kayıtlı Kullanıcı</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">{users.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-muted">Açık İçerikler</p>
          <p className="mt-1 text-2xl font-extrabold text-ink">
            {publicSets.length + publicNotebooks.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-muted">Bugünkü AI İsteği</p>
          <p className="mt-1 text-2xl font-extrabold text-accent">{aiStats.todayRequests}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink-muted">Önbellek İsabeti</p>
          <p className="mt-1 text-2xl font-extrabold text-success">{aiStats.todayCacheHits}</p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {(
          [
            ["users", tr.admin.usersTab, Users],
            ["moderation", tr.admin.moderationTab, EyeOff],
            ["ai", tr.admin.aiLogsTab, Activity],
            ["audit", tr.admin.auditTab, FileSearch],
          ] as const
        ).map(([key, label, Icon]) => (
          <Button
            key={key}
            variant={tab === key ? "primary" : "secondary"}
            size="sm"
            onClick={() => setTab(key)}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Button>
        ))}
      </div>

      {tab === "users" ? (
        <div className="space-y-3">
          {users.map((u) => {
            const draft = drafts[u.id] ?? { role: "STUDENT" as const, aiDailyLimit: u.aiDailyLimit };
            return (
              <Card key={u.id} className="p-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-bold text-ink">
                      {u.name}{" "}
                      <span className="text-xs font-normal text-ink-muted">({u.email})</span>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {u._count.studySets} set • {u._count.notebooks} defter •{" "}
                      {u._count.aiUsageLogs} AI çağrısı
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`${u.name} rolü`}
                      disabled={u.id === currentAdminId}
                      value={draft.role}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [u.id]: {
                            ...draft,
                            role: e.target.value as "STUDENT" | "INSTRUCTOR" | "ADMIN",
                          },
                        }))
                      }
                      className="min-h-[38px] rounded-xl border border-line bg-card px-3 text-xs font-bold text-ink"
                    >
                      <option value="STUDENT">STUDENT</option>
                      <option value="INSTRUCTOR">INSTRUCTOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>

                    <div className="w-28">
                      <Input
                        type="number"
                        min={0}
                        max={5000}
                        aria-label={`${u.name} günlük AI kotası`}
                        value={draft.aiDailyLimit}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [u.id]: {
                              ...draft,
                              aiDailyLimit: Number(e.target.value) || 0,
                            },
                          }))
                        }
                      />
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === u.id}
                      onClick={() => handleSaveUser(u.id)}
                    >
                      Kaydet
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === "moderation" ? (
        <div className="space-y-4">
          {publicSets.length === 0 && publicNotebooks.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">
              Şu anda herkese açık (PUBLIC) işaretlenmiş içerik bulunmuyor.
            </Card>
          ) : null}
          {publicSets.map((s) => (
            <Card key={s.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <Badge variant="accent">Bilgi Kartı Seti ({s._count.cards} kart)</Badge>
                <p className="mt-1 font-bold text-ink">{s.title}</p>
                <p className="text-xs text-ink-muted">Sahibi: {s.owner.name} ({s.owner.email})</p>
              </div>
              <Button
                variant="danger"
                size="sm"
                disabled={busyId === s.id}
                onClick={() => handleModerate("SET", s.id)}
              >
                <EyeOff className="h-4 w-4" />
                Yayından Kaldır
              </Button>
            </Card>
          ))}
          {publicNotebooks.map((nb) => (
            <Card key={nb.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <Badge variant="accent">AI Kaynak Defteri ({nb._count.sources} kaynak)</Badge>
                <p className="mt-1 font-bold text-ink">{nb.title}</p>
                <p className="text-xs text-ink-muted">Sahibi: {nb.owner.name} ({nb.owner.email})</p>
              </div>
              <Button
                variant="danger"
                size="sm"
                disabled={busyId === nb.id}
                onClick={() => handleModerate("NOTEBOOK", nb.id)}
              >
                <EyeOff className="h-4 w-4" />
                Yayından Kaldır
              </Button>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "ai" ? (
        <div className="space-y-2.5">
          {aiStats.recentLogs.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">
              Henüz kayıtlı AI kullanım günlüğü bulunmuyor.
            </Card>
          ) : (
            aiStats.recentLogs.map((log) => (
              <Card key={log.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="text-sm font-bold text-ink">
                    {log.feature} • <span className="font-mono text-xs text-accent">{log.model}</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {log.user.name} • {new Date(log.createdAt).toLocaleString("tr-TR")}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant={log.cacheHit ? "success" : "default"}>
                    {log.cacheHit ? "Önbellek" : `${log.promptTokens + log.completionTokens} token`}
                  </Badge>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {tab === "audit" ? (
        <div className="space-y-2.5">
          {auditLogs.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">
              Henüz denetim kaydı bulunmuyor.
            </Card>
          ) : (
            auditLogs.map((a) => (
              <Card key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="font-mono text-xs font-bold text-accent">{a.action}</p>
                  <p className="text-xs text-ink-muted">
                    Aktör: {a.actor ? `${a.actor.name} (${a.actor.email})` : "Anonim / Silinmiş"} •
                    Hedef: {a.targetType} {a.targetId ? `#${a.targetId.slice(0, 8)}` : ""}
                  </p>
                </div>
                <span className="text-[11px] text-ink-muted">
                  {new Date(a.createdAt).toLocaleString("tr-TR")}
                </span>
              </Card>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

