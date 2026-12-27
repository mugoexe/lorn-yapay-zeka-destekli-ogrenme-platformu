import { canCreateClass } from "@/server/auth/class-policy";
import { getOptionalActor } from "@/server/auth/guards";
import { getLibraryViewData } from "@/features/library/service";
import { getStudyDashboardStats } from "@/features/study/service";
import { StudyStatsBanner } from "@/features/study/study-stats-banner";
import { LibraryView, type LibraryTabKey } from "@/features/library/library-view";

interface LibraryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const params = await searchParams;
  const actor = await getOptionalActor();

  const rawTab = typeof params.tab === "string" ? params.tab : "flashcards";
  const rawQuery = typeof params.q === "string" ? params.q : "";
  const rawSort = typeof params.sort === "string" ? params.sort : "recent";
  const folderId = typeof params.folderId === "string" ? params.folderId : undefined;

  const [data, studyStats] = await Promise.all([
    getLibraryViewData(
      {
        tab: ["flashcards", "notebooks", "activities", "classes", "folders", "tests"].includes(
          rawTab,
        )
          ? rawTab
          : "flashcards",
        q: rawQuery,
        sort: ["recent", "alpha", "cards"].includes(rawSort) ? rawSort : "recent",
        folderId,
      },
      actor,
    ),
    getStudyDashboardStats(actor),
  ]);

  return (
    <div className="space-y-6">
      {actor ? <StudyStatsBanner stats={studyStats} /> : null}
      <LibraryView
        canCreateClass={canCreateClass(actor)}
        isAuthenticated={Boolean(actor)}
        currentActorId={actor?.id ?? null}
        initialTab={data.filter.tab as LibraryTabKey}
        initialQuery={data.filter.q}
        initialSort={data.filter.sort}
        activeFolderId={folderId}
        sets={data.sets.map((s) => ({
          id: s.id,
          ownerId: s.ownerId,
          title: s.title,
          description: s.description,
          visibility: s.visibility,
          updatedAt: s.updatedAt.toISOString(),
          ownerName: s.owner.name,
          folderName: s.folder?.name ?? null,
          cardCount: s._count.cards,
        }))}
        folders={data.folders.map((f) => ({
          id: f.id,
          name: f.name,
          description: f.description,
          isPinned: f.isPinned,
          setCount: f._count.studySets,
        }))}
        classes={data.classes.map((c) => ({
          id: c.id,
          ownerId: c.ownerId,
          name: c.name,
          description: c.description,
          inviteCode: c.inviteCode,
          isStudyGroup: c.isStudyGroup,
          memberCount: c._count.members,
          setCount: c._count.studySets,
        }))}
        notebooks={data.notebooks.map((n) => ({
          id: n.id,
          title: n.title,
          description: n.description,
          sourceCount: n._count.sources,
        }))}
        testAttempts={data.testAttempts.map((t) => ({
          id: t.id,
          setId: t.setId,
          setTitle: t.studySet.title,
          totalQuestions: t.totalQuestions,
          correctCount: t.correctCount,
          dontKnowCount: t.dontKnowCount,
          scorePercent: t.scorePercent,
          createdAt: t.createdAt.toISOString(),
        }))}
        activities={data.activities.map((a) => ({
          ...a,
          createdAt: a.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
