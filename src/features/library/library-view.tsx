"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  FileCheck2,
  FolderClosed,
  Gamepad2,
  GraduationCap,
  Layers,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Workflow,
} from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import {
  createClassGroupAction,
  deleteClassGroupAction,
  deleteFolderAction,
  toggleFolderPinAction,
} from "@/features/library/actions";

export type LibraryTabKey =
  "flashcards" | "notebooks" | "activities" | "classes" | "folders" | "tests";

export interface LibrarySetSummary {
  id: string;
  ownerId: string;
  title: string;
  description: string | null;
  visibility: string;
  updatedAt: string;
  ownerName: string;
  folderName: string | null;
  cardCount: number;
}

export interface LibraryFolderSummary {
  id: string;
  name: string;
  description: string | null;
  isPinned: boolean;
  setCount: number;
}

export interface LibraryClassSummary {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  inviteCode: string;
  isStudyGroup: boolean;
  memberCount: number;
  setCount: number;
}

export interface LibraryNotebookSummary {
  id: string;
  title: string;
  description: string | null;
  sourceCount: number;
}

export interface LibraryTestAttemptSummary {
  id: string;
  setId: string;
  setTitle: string;
  totalQuestions: number;
  correctCount: number;
  dontKnowCount: number;
  scorePercent: number;
  createdAt: string;
}

export interface LibraryActivitySummary {
  id: string;
  kind: "TEST" | "GAME" | "STUDIO";
  title: string;
  subtitle: string;
  badge: string;
  href: string;
  createdAt: string;
}

interface LibraryViewProps {
  canCreateClass: boolean;
  isAuthenticated: boolean;
  currentActorId?: string | null;
  initialTab: LibraryTabKey;
  initialQuery: string;
  initialSort: "recent" | "alpha" | "cards";
  activeFolderId?: string;
  sets: LibrarySetSummary[];
  folders: LibraryFolderSummary[];
  classes: LibraryClassSummary[];
  notebooks: LibraryNotebookSummary[];
  testAttempts?: LibraryTestAttemptSummary[];
  activities?: LibraryActivitySummary[];
}

const tabs: Array<{ key: LibraryTabKey; label: string }> = [
  { key: "flashcards", label: tr.library.tabs.flashcards },
  { key: "activities", label: tr.library.tabs.activities },
  { key: "classes", label: tr.library.tabs.classes },
  { key: "folders", label: tr.library.tabs.folders },
  { key: "tests", label: tr.library.tabs.practiceTests },
  { key: "notebooks", label: tr.library.tabs.notebooks },
];

export function LibraryView({
  isAuthenticated,
  currentActorId = null,
  canCreateClass,
  initialTab,
  initialQuery,
  initialSort,
  activeFolderId,
  sets,
  folders,
  classes,
  notebooks,
  testAttempts = [],
  activities = [],
}: LibraryViewProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [activeTab, setActiveTab] = React.useState<LibraryTabKey>(initialTab);
  const [search, setSearch] = React.useState(initialQuery);
  const [sort, setSort] = React.useState<"recent" | "alpha" | "cards">(initialSort);
  const [classModalOpen, setClassModalOpen] = React.useState(false);
  const [className, setClassName] = React.useState("");
  const [classDesc, setClassDesc] = React.useState("");
  const [isStudyGroup, setIsStudyGroup] = React.useState(false);
  const [, startTransition] = React.useTransition();

  const [optimisticFolders, applyOptimisticPin] = React.useOptimistic(
    folders,
    (state: LibraryFolderSummary[], update: { id: string; isPinned: boolean }) =>
      state.map((f) => (f.id === update.id ? { ...f, isPinned: update.isPinned } : f)),
  );

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  React.useEffect(() => {
    setSearch(initialQuery);
  }, [initialQuery]);

  const qNorm = search.trim().toLocaleLowerCase("tr-TR");

  const filteredSets = React.useMemo(() => {
    const base = qNorm
      ? sets.filter(
          (s) =>
            s.title.toLocaleLowerCase("tr-TR").includes(qNorm) ||
            (s.description ?? "").toLocaleLowerCase("tr-TR").includes(qNorm),
        )
      : sets;

    return [...base].sort((a, b) => {
      if (sort === "alpha") return a.title.localeCompare(b.title, "tr");
      if (sort === "cards") return b.cardCount - a.cardCount;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [sets, qNorm, sort]);

  const filteredFolders = React.useMemo(
    () =>
      qNorm
        ? optimisticFolders.filter(
            (f) =>
              f.name.toLocaleLowerCase("tr-TR").includes(qNorm) ||
              (f.description ?? "").toLocaleLowerCase("tr-TR").includes(qNorm),
          )
        : optimisticFolders,
    [optimisticFolders, qNorm],
  );

  const filteredClasses = React.useMemo(
    () =>
      qNorm
        ? classes.filter(
            (c) =>
              c.name.toLocaleLowerCase("tr-TR").includes(qNorm) ||
              c.inviteCode.toLocaleLowerCase("tr-TR").includes(qNorm),
          )
        : classes,
    [classes, qNorm],
  );

  const filteredNotebooks = React.useMemo(
    () =>
      qNorm
        ? notebooks.filter(
            (n) =>
              n.title.toLocaleLowerCase("tr-TR").includes(qNorm) ||
              (n.description ?? "").toLocaleLowerCase("tr-TR").includes(qNorm),
          )
        : notebooks,
    [notebooks, qNorm],
  );

  const filteredTests = React.useMemo(
    () =>
      qNorm
        ? testAttempts.filter((t) => t.setTitle.toLocaleLowerCase("tr-TR").includes(qNorm))
        : testAttempts,
    [testAttempts, qNorm],
  );

  const filteredActivities = React.useMemo(
    () =>
      qNorm
        ? activities.filter(
            (a) =>
              a.title.toLocaleLowerCase("tr-TR").includes(qNorm) ||
              a.subtitle.toLocaleLowerCase("tr-TR").includes(qNorm),
          )
        : activities,
    [activities, qNorm],
  );

  function handlePinToggle(folder: LibraryFolderSummary) {
    const nextPinned = !folder.isPinned;
    startTransition(async () => {
      applyOptimisticPin({ id: folder.id, isPinned: nextPinned });
      const res = await toggleFolderPinAction({ id: folder.id, isPinned: nextPinned });
      if (!res.ok) {
        notify(res.error ?? "Sabitleme güncellenemedi.", "error");
        return;
      }
      router.refresh();
    });
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    const res = await createClassGroupAction({
      name: className,
      description: classDesc,
      isStudyGroup,
    });
    if (!res.ok) {
      notify(res.error ?? "Sınıf oluşturulamadı.", "error");
      return;
    }
    setClassName("");
    setClassDesc("");
    setClassModalOpen(false);
    notify(`Davet kodu: ${res.data?.inviteCode} ile sınıf oluşturuldu.`, "success");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {tr.library.heading}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{tr.library.subtitle}</p>
        </div>
        {activeFolderId ? (
          <Link
            href="/library?tab=flashcards"
            className="text-xs font-semibold text-accent hover:underline"
          >
            Klasör filtresini temizle ✕
          </Link>
        ) : null}
      </div>

      <nav aria-label="Kütüphane sekmeleri" className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={
              activeTab === tab.key
                ? "min-h-[40px] rounded-full border-2 border-ink bg-surface-elevated px-4 py-1.5 text-sm font-semibold text-ink"
                : "min-h-[40px] rounded-full border border-line bg-card/70 px-4 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:bg-card hover:text-ink"
            }
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <Card className="border-line bg-card/90">
        <div className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-accent">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                {tr.library.createSetBannerTitle}
              </h2>
              <p className="text-xs text-ink-muted">
                Terimleri elle girin veya CSV / Excel / metin yapıştırarak toplu aktarın.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {canCreateClass ? (
              <Button variant="secondary" size="md" onClick={() => setClassModalOpen(true)}>
                <GraduationCap className="h-4 w-4 text-accent" />
                {tr.library.newClassCta}
              </Button>
            ) : (
              isAuthenticated && (
                <Link className="self-center font-bold text-accent" href="/classes">
                  Sınıfa katıl
                </Link>
              )
            )}
            <Link href={isAuthenticated ? "/sets/new" : "/login"}>
              <Button variant="primary" size="md">
                <Plus className="h-4 w-4" />
                {tr.library.createSetCta}
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "recent" | "alpha" | "cards")}
          aria-label="Sıralama ölçütü"
          className="h-11 rounded-xl border border-line bg-surface-elevated px-3.5 text-sm font-semibold text-ink sm:w-48"
        >
          <option value="recent">{tr.library.sortRecent}</option>
          <option value="alpha">{tr.library.sortAlpha}</option>
          <option value="cards">{tr.library.sortCards}</option>
        </select>

        <label className="relative block w-full sm:max-w-md">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr.library.searchSetsPlaceholder}
            aria-label={tr.library.searchSetsPlaceholder}
            className="h-11 w-full rounded-xl border border-line bg-card pl-4 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
          />
        </label>
      </div>

      {activeTab === "folders" ? (
        filteredFolders.length === 0 ? (
          <Card className="p-10 text-center">
            <FolderClosed className="mx-auto h-10 w-10 text-accent" />
            <h3 className="mt-3 text-lg font-bold">{tr.library.emptyFoldersTitle}</h3>
            <p className="mt-1 text-sm text-ink-muted">{tr.library.emptyFoldersDesc}</p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredFolders.map((folder) => (
              <Card key={folder.id} className="flex items-center justify-between gap-3 p-5">
                <Link
                  href={`/library?tab=flashcards&folderId=${folder.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center gap-2">
                    <FolderClosed className="h-5 w-5 text-accent" />
                    <h3 className="truncate text-base font-bold text-ink">{folder.name}</h3>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {folder.setCount} set {folder.description ? `• ${folder.description}` : ""}
                  </p>
                </Link>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="icon"
                    variant={folder.isPinned ? "primary" : "ghost"}
                    aria-label={folder.isPinned ? tr.library.unpinFolder : tr.library.pinFolder}
                    onClick={() => handlePinToggle(folder)}
                  >
                    <Pin className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={tr.library.deleteConfirm}
                    onClick={async () => {
                      const res = await deleteFolderAction({ id: folder.id });
                      if (!res.ok) {
                        notify(res.error ?? "Klasör silinemedi.", "error");
                        return;
                      }
                      notify("Klasör silindi.", "info");
                      router.refresh();
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-status-repeat" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : activeTab === "classes" ? (
        filteredClasses.length === 0 ? (
          <Card className="p-10 text-center">
            <GraduationCap className="mx-auto h-10 w-10 text-accent" />
            <h3 className="mt-3 text-lg font-bold">{tr.library.emptyClassesTitle}</h3>
            <p className="mt-1 text-sm text-ink-muted">
              {canCreateClass
                ? tr.library.emptyClassesDesc
                : "Sınıfa davet koduyla katılabilir veya bir çalışma grubu kurabilirsin."}
            </p>
            <Link
              href={isAuthenticated ? "/groups" : "/login"}
              className="mt-4 inline-block font-bold text-accent"
            >
              Çalışma gruplarına git
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredClasses.map((cls) => {
              const canDeleteClass = Boolean(
                currentActorId &&
                cls.ownerId === currentActorId &&
                (canCreateClass || cls.isStudyGroup),
              );
              return (
                <Card
                  key={cls.id}
                  className="flex items-center justify-between gap-3 p-5 hover:bg-card-hover"
                >
                  <Link href={`/classes/${cls.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <GraduationCap className="h-5 w-5 text-accent" />
                      <h3 className="truncate text-base font-bold text-ink">{cls.name}</h3>
                      {cls.inviteCode && <Badge variant="accent">Kod: {cls.inviteCode}</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      {cls.memberCount} üye • {cls.setCount} set
                    </p>
                  </Link>
                  {canDeleteClass ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={tr.library.deleteConfirm}
                      onClick={async () => {
                        const res = await deleteClassGroupAction({ id: cls.id });
                        if (!res.ok) {
                          notify(res.error ?? "Sınıf silinemedi.", "error");
                          return;
                        }
                        notify("Sınıf silindi.", "info");
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-status-repeat" />
                    </Button>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )
      ) : activeTab === "notebooks" ? (
        <div className="grid gap-4">
          {filteredNotebooks.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">
              Henüz PDF kaynak defteri bulunmuyor.
              <div className="mt-4">
                <Link href="/notebooks">
                  <Button variant="primary">+ Yeni AI Kaynak Defteri Aç</Button>
                </Link>
              </div>
            </Card>
          ) : (
            filteredNotebooks.map((nb) => (
              <Link key={nb.id} href={`/notebooks/${nb.id}`}>
                <Card className="flex items-center justify-between p-5 hover:bg-card-hover">
                  <div className="flex items-center gap-3">
                    <BookOpen className="h-5 w-5 text-accent" />
                    <div>
                      <h3 className="text-base font-bold text-ink">{nb.title}</h3>
                      <p className="text-xs text-ink-muted">{nb.sourceCount} PDF / ders kaynağı</p>
                    </div>
                  </div>
                  <Badge variant="accent">3 Sütunlu RAG Stüdyo</Badge>
                </Card>
              </Link>
            ))
          )}
        </div>
      ) : activeTab === "activities" ? (
        filteredActivities.length === 0 ? (
          <Card className="p-10 text-center">
            <Workflow className="mx-auto h-10 w-10 text-accent" />
            <h3 className="mt-3 text-lg font-bold">Henüz Kayıtlı Çalışma Etkinliği Yok</h3>
            <p className="mt-1 text-sm text-ink-muted">
              Tamamladığınız deneme sınavları, öğrenme oyunları ve AI Studio üretimleri burada zaman
              çizelgesi olarak listelenir.
            </p>
          </Card>
        ) : (
          <div className="grid gap-3.5">
            {filteredActivities.map((act) => {
              const ActIcon =
                act.kind === "GAME" ? Gamepad2 : act.kind === "STUDIO" ? Sparkles : FileCheck2;
              return (
                <Link key={act.id} href={act.href}>
                  <Card className="flex items-center justify-between gap-4 p-5 hover:bg-card-hover">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                        <ActIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-ink">{act.title}</h3>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {act.subtitle} • {new Date(act.createdAt).toLocaleString("tr-TR")}
                        </p>
                      </div>
                    </div>
                    <Badge variant="accent">{act.badge}</Badge>
                  </Card>
                </Link>
              );
            })}
          </div>
        )
      ) : activeTab === "tests" ? (
        filteredTests.length === 0 ? (
          <Card className="p-10 text-center">
            <FileCheck2 className="mx-auto h-10 w-10 text-accent" />
            <h3 className="mt-3 text-lg font-bold">{tr.testMode.emptyAttemptsTitle}</h3>
            <p className="mt-1 text-sm text-ink-muted">{tr.testMode.emptyAttemptsDesc}</p>
          </Card>
        ) : (
          <div className="grid gap-3.5">
            {filteredTests.map((att) => (
              <Link key={att.id} href={`/sets/${att.setId}/test`}>
                <Card className="flex items-center justify-between gap-4 p-5 hover:bg-card-hover">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                      <FileCheck2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-ink">{att.setTitle}</h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {att.correctCount} / {att.totalQuestions} doğru • {att.dontKnowCount} boş
                      </p>
                    </div>
                  </div>
                  <Badge variant={att.scorePercent >= 70 ? "success" : "warn"}>
                    %{att.scorePercent}
                  </Badge>
                </Card>
              </Link>
            ))}
          </div>
        )
      ) : filteredSets.length === 0 ? (
        <Card className="p-10 text-center">
          <Layers className="mx-auto h-10 w-10 text-accent" />
          <h3 className="mt-3 text-lg font-bold">{tr.library.emptySetsTitle}</h3>
          <p className="mt-1 text-sm text-ink-muted">{tr.library.emptySetsDesc}</p>
          <Link href={isAuthenticated ? "/sets/new" : "/login"} className="mt-4 inline-block">
            <Button variant="primary">{tr.library.createSetCta}</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-3.5">
          {filteredSets.map((set) => (
            <Link key={set.id} href={`/sets/${set.id}`}>
              <Card className="p-5 hover:bg-card-hover">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-ink">{set.title}</h3>
                      <p className="mt-1 text-xs text-ink-muted">
                        {set.cardCount} {tr.sets.cardsCountSuffix} • {set.ownerName}
                        {set.folderName ? ` • 📁 ${set.folderName}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Badge variant={set.visibility === "PUBLIC" ? "success" : "default"}>
                      {set.visibility === "PUBLIC"
                        ? "Açık"
                        : set.visibility === "CLASS_ONLY"
                          ? "Sınıf"
                          : "Özel"}
                    </Badge>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Dialog
        open={canCreateClass && classModalOpen}
        onOpenChange={setClassModalOpen}
        title={tr.library.newClassCta}
        description="Benzersiz davet koduyla sınıf veya çalışma grubu oluşturun."
      >
        <form onSubmit={handleCreateClass} className="space-y-4">
          <Input
            required
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="Örn. Bartın MYO — Yapay Zekâ Operatörlüğü"
          />
          <Input
            value={classDesc}
            onChange={(e) => setClassDesc(e.target.value)}
            placeholder="Açıklama (isteğe bağlı)"
          />
          <div className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3">
            <span className="text-sm font-medium">Çalışma Grubu olarak işaretle</span>
            <Switch
              checked={isStudyGroup}
              onCheckedChange={setIsStudyGroup}
              label="Çalışma Grubu"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClassModalOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={className.trim().length < 2}>
              {tr.common.save}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
