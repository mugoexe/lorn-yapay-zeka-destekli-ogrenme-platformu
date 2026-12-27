"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, Copy, Layers, LogOut, Plus, Trash2, Users } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { deleteClassGroupAction } from "@/features/library/actions";
import { assignResourceToClassAction, leaveClassGroupAction } from "@/features/social/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

interface ClassDetailViewProps {
  group: {
    id: string;
    name: string;
    description: string | null;
    inviteCode: string;
    isStudyGroup: boolean;
    owner: { name: string; role: string };
  };
  isOwner: boolean;
  canAssign: boolean;
  canLeave: boolean;
  members: Array<{
    id: string;
    role: string;
    user: { id: string; name: string; role: string };
  }>;
  studySets: Array<{
    id: string;
    title: string;
    description: string | null;
    owner: { name: string };
    _count: { cards: number };
  }>;
  notebooks: Array<{
    id: string;
    title: string;
    description: string | null;
    owner: { name: string };
    _count: { sources: number };
  }>;
  assignableSets: Array<{ id: string; title: string; classId: string | null }>;
  assignableNotebooks: Array<{ id: string; title: string; classId: string | null }>;
}

export function ClassDetailView({
  group,
  isOwner,
  canAssign,
  canLeave,
  members,
  studySets,
  notebooks,
  assignableSets,
  assignableNotebooks,
}: ClassDetailViewProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [assignOpen, setAssignOpen] = React.useState(false);
  const [resourceType, setResourceType] = React.useState<"SET" | "NOTEBOOK">("SET");
  const [selectedId, setSelectedId] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const options = resourceType === "SET" ? assignableSets : assignableNotebooks;

  React.useEffect(() => {
    setSelectedId(options[0]?.id ?? "");
  }, [resourceType, options]);

  async function handleCopyInvite() {
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      notify(`Davet kodu panoya kopyalandı: ${group.inviteCode}`, "success");
    } catch {
      notify(`Davet kodu: ${group.inviteCode}`, "info");
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    const res = await assignResourceToClassAction({
      classId: group.id,
      resourceType,
      resourceId: selectedId,
    });
    setBusy(false);
    if (!res.ok) {
      notify(res.error ?? "Materyal atanamadı.", "error");
      return;
    }
    setAssignOpen(false);
    notify("Materyal sınıfa eklendi ve üyelere bildirim gönderildi!", "success");
    router.refresh();
  }

  async function handleLeave() {
    setBusy(true);
    const res = await leaveClassGroupAction({ classId: group.id });
    setBusy(false);
    if (!res.ok) {
      notify(res.error ?? "Ayrılma işlemi başarısız.", "error");
      return;
    }
    notify("Alana üyeliğiniz sonlandırıldı.", "info");
    router.push(group.isStudyGroup ? "/groups" : "/classes");
    router.refresh();
  }

  async function handleDelete() {
    setBusy(true);
    const res = await deleteClassGroupAction({ id: group.id });
    setBusy(false);
    if (!res.ok) {
      notify(res.error ?? "Silinemedi.", "error");
      return;
    }
    notify("Sınıf / grup silindi.", "success");
    router.push(group.isStudyGroup ? "/groups" : "/classes");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href={group.isStudyGroup ? "/groups" : "/classes"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        {group.isStudyGroup ? "Çalışma Gruplarına Dön" : "Sınıflara Dön"}
      </Link>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{group.name}</h1>
              <Badge variant="accent">{group.isStudyGroup ? "Çalışma Grubu" : "Ders Sınıfı"}</Badge>
            </div>
            {group.description ? (
              <p className="text-sm text-ink-muted">{group.description}</p>
            ) : null}
            <p className="text-xs text-ink-muted">
              Kurucu: {group.owner.name} • {members.length} üye
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <Button variant="secondary" size="sm" onClick={handleCopyInvite}>
                <Copy className="h-4 w-4" />
                Kod: {group.inviteCode}
              </Button>
            )}
            {canAssign && (
              <Button variant="primary" size="sm" onClick={() => setAssignOpen(true)}>
                <Plus className="h-4 w-4" />
                {tr.social.assignMaterialBtn}
              </Button>
            )}
            {isOwner ? (
              <Button variant="danger" size="sm" disabled={busy} onClick={handleDelete}>
                <Trash2 className="h-4 w-4" />
                Sil
              </Button>
            ) : (
              canLeave && (
                <Button variant="ghost" size="sm" disabled={busy} onClick={handleLeave}>
                  <LogOut className="h-4 w-4" />
                  {tr.social.leaveBtn}
                </Button>
              )
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
              Sınıf Bilgi Kartı Setleri ({studySets.length})
            </h2>
            {studySets.length === 0 ? (
              <Card className="p-6 text-sm text-ink-muted">
                Bu sınıfa henüz bir bilgi kartı seti atanmadı.
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {studySets.map((set) => (
                  <Link key={set.id} href={`/sets/${set.id}`}>
                    <Card className="h-full p-4 hover:bg-card-hover">
                      <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                        <Layers className="h-4 w-4" />
                        <span>{set._count.cards} terim</span>
                      </div>
                      <h3 className="mt-1 font-bold text-ink">{set.title}</h3>
                      <p className="mt-1 text-xs text-ink-muted">Paylaşan: {set.owner.name}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
              Sınıf AI Kaynak Defterleri ({notebooks.length})
            </h2>
            {notebooks.length === 0 ? (
              <Card className="p-6 text-sm text-ink-muted">
                Bu sınıfa henüz bir AI kaynak defteri atanmadı.
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {notebooks.map((nb) => (
                  <Link key={nb.id} href={`/notebooks/${nb.id}`}>
                    <Card className="h-full p-4 hover:bg-card-hover">
                      <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                        <BookOpen className="h-4 w-4" />
                        <span>{nb._count.sources} kaynak</span>
                      </div>
                      <h3 className="mt-1 font-bold text-ink">{nb.title}</h3>
                      <p className="mt-1 text-xs text-ink-muted">Paylaşan: {nb.owner.name}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
            Üyeler ({members.length})
          </h2>
          <Card className="divide-y divide-line p-2">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 text-accent" />
                  <div>
                    <p className="text-sm font-semibold text-ink">{m.user.name}</p>
                    <p className="text-[11px] text-ink-muted">{m.user.role}</p>
                  </div>
                </div>
                <Badge variant={m.role === "OWNER" ? "accent" : "default"}>
                  {m.role === "OWNER" ? "Kurucu" : "Üye"}
                </Badge>
              </div>
            ))}
          </Card>
        </aside>
      </div>

      <Dialog
        open={canAssign && assignOpen}
        onOpenChange={setAssignOpen}
        title="Sınıfa Materyal Ata"
        description="Seçtiğiniz set veya not defteri tüm sınıf üyelerinin erişimine açılır ve üyelere bildirim iletilir."
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["SET", "Bilgi Kartı Seti"],
                ["NOTEBOOK", "AI Kaynak Defteri"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setResourceType(t)}
                className={`min-h-[40px] rounded-xl border text-xs font-bold ${
                  resourceType === t
                    ? "border-accent bg-accent-subtle text-ink"
                    : "border-line bg-card text-ink-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {options.length === 0 ? (
            <p className="rounded-xl border border-line bg-card p-3 text-xs text-ink-muted">
              Atanabilecek kayıtlı materyaliniz bulunmuyor. Önce kütüphanenizde bir materyal
              oluşturun.
            </p>
          ) : (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Materyal seç"
              className="min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
            >
              {options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.title}
                </option>
              ))}
            </select>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAssignOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={busy || !selectedId || options.length === 0}
            >
              {busy ? "Atanıyor..." : "Sınıfa Ata"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
