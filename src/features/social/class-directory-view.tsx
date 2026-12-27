"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, GraduationCap, KeyRound, Layers, Users } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { createClassGroupAction } from "@/features/library/actions";
import { joinClassByCodeAction } from "@/features/social/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface ClassDirectoryItem {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  inviteCode: string;
  isStudyGroup: boolean;
  owner: { name: string; role: string };
  _count: { members: number; studySets: number; notebooks: number };
}

interface ClassDirectoryViewProps {
  canCreateClass: boolean;
  isStudyGroup: boolean;
  actorId: string;
  items: ClassDirectoryItem[];
}

export function ClassDirectoryView({
  isStudyGroup,
  canCreateClass,
  actorId,
  items,
}: ClassDirectoryViewProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [joinCode, setJoinCode] = React.useState("");
  const [joining, setJoining] = React.useState(false);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    const res = await joinClassByCodeAction({ inviteCode: joinCode });
    setJoining(false);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Katılım başarısız oldu.", "error");
      return;
    }
    setJoinCode("");
    notify(
      res.data.alreadyMember
        ? `"${res.data.name}" alanına zaten üyesiniz.`
        : `"${res.data.name}" alanına katıldınız!`,
      "success",
    );
    router.push(`/classes/${res.data.classId}`);
    router.refresh();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    const res = await createClassGroupAction({
      name,
      description,
      isStudyGroup,
    });
    setCreating(false);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Oluşturulamadı.", "error");
      return;
    }
    setName("");
    setDescription("");
    setCreateOpen(false);
    notify(`Davet kodu hazır: ${res.data.inviteCode}`, "success");
    router.push(`/classes/${res.data.id}`);
    router.refresh();
  }

  async function copyInvite(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Davet kodu kopyalandı: ${code}`, "success");
    } catch {
      notify(`Davet kodu: ${code}`, "info");
    }
  }

  const heading = isStudyGroup ? tr.social.groupsHeading : tr.social.classesHeading;
  const canCreate = isStudyGroup || canCreateClass;
  const subtitle = isStudyGroup
    ? tr.social.groupsSubtitle
    : canCreateClass
      ? tr.social.classesSubtitle
      : "Eğitmeninin verdiği davet koduyla sınıfa katıl ve ders materyallerine ulaş.";
  const createLabel = isStudyGroup ? tr.social.createGroupBtn : tr.social.createClassBtn;
  const HeaderIcon = isStudyGroup ? Users : GraduationCap;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <HeaderIcon className="h-7 w-7 text-accent" />
            <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{heading}</h1>
          </div>
          <p className="text-sm text-ink-muted">{subtitle}</p>
        </div>
        {canCreate && (
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            {createLabel}
          </Button>
        )}
      </div>

      <Card className="p-4 sm:p-5">
        <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <KeyRound className="h-4 w-4 text-accent" />
            <span>Davet Kodu ile Katıl:</span>
          </div>
          <div className="flex flex-1 gap-2">
            <Input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={tr.social.joinByCodePlaceholder}
              aria-label="Davet kodu"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={joining || joinCode.trim().length < 4}
            >
              {joining ? "Katılıyor..." : tr.social.joinBtn}
            </Button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <Card className="p-10 text-center">
          <HeaderIcon className="mx-auto h-10 w-10 text-accent" />
          <h2 className="mt-3 text-lg font-bold text-ink">{tr.library.emptyClassesTitle}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
            {isStudyGroup
              ? "Bir çalışma grubu oluştur veya arkadaşının koduyla katıl."
              : canCreateClass
                ? "Sınıfını oluştur ve davet kodunu öğrencilerinle paylaş."
                : "Henüz bir sınıfa katılmadın. Çalışma gruplarını kendin oluşturabilirsin."}
          </p>
          {!canCreate && (
            <Link href="/groups" className="mt-4 inline-block font-bold text-accent">
              Çalışma gruplarına git
            </Link>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isOwner = item.ownerId === actorId;
            return (
              <Card key={item.id} className="flex flex-col justify-between p-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/classes/${item.id}`}
                      className="text-lg font-bold text-ink hover:text-accent"
                    >
                      {item.name}
                    </Link>
                    <Badge variant={isOwner ? "accent" : "default"}>
                      {isOwner ? "Kurucu" : "Üye"}
                    </Badge>
                  </div>
                  {item.description ? (
                    <p className="line-clamp-2 text-xs text-ink-muted">{item.description}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-accent" />
                      {item._count.members} üye
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-accent" />
                      {item._count.studySets} set
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-accent" />
                      {item._count.notebooks} defter
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  {item.inviteCode && (
                    <button
                      type="button"
                      onClick={() => copyInvite(item.inviteCode)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-mono font-bold text-ink hover:border-accent"
                    >
                      <Copy className="h-3.5 w-3.5 text-accent" />
                      {item.inviteCode}
                    </button>
                  )}
                  <Link href={`/classes/${item.id}`}>
                    <Button variant="secondary" size="sm">
                      Aç
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={canCreate && createOpen}
        onOpenChange={setCreateOpen}
        title={isStudyGroup ? "Yeni Çalışma Grubu Oluştur" : "Yeni Sınıf Oluştur"}
        description="Oluşturulduğunda otomatik olarak benzersiz bir davet kodu üretilir."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              isStudyGroup
                ? "Örn. YZP Final Hazırlık Grubu"
                : "Örn. Yapay Zekâ ve Bulut Teknolojileri — 2026"
            }
            aria-label="Ad"
          />
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Açıklama veya ders kodu (isteğe bağlı)"
            aria-label="Açıklama"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={creating || !name.trim()}>
              {creating ? "Oluşturuluyor..." : tr.common.save}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
