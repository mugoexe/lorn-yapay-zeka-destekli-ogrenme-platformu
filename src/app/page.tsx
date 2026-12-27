import { canCreateClass } from "@/server/auth/class-policy";
import { Sparkles, Volume2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { getLibraryViewData } from "@/features/library/service";
import { getStudyDashboardStats } from "@/features/study/service";
import { StudyStatsBanner } from "@/features/study/study-stats-banner";
import { LibraryView } from "@/features/library/library-view";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function HomePage() {
  const actor = await getOptionalActor();
  const [data, studyStats] = await Promise.all([
    getLibraryViewData({}, actor),
    getStudyDashboardStats(actor),
  ]);

  return (
    <div className="space-y-10">
      {actor ? <StudyStatsBanner stats={studyStats} /> : null}
      <LibraryView
        canCreateClass={canCreateClass(actor)}
        isAuthenticated={Boolean(actor)}
        currentActorId={actor?.id ?? null}
        initialTab="flashcards"
        initialQuery=""
        initialSort="recent"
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

      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2">
        <Card className="bg-surface-elevated">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Volume2 className="h-4 w-4 text-accent" />
                {tr.library.sm2PreviewTitle}
              </CardTitle>
              <Badge variant="default">SM-2</Badge>
            </div>
            <CardDescription>
              Her bilgi kartı sonrasında unutma eğrisini kıran dinamik tekrar planlayıcısı:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.values(tr.library.sm2Ratings).map((rating) => (
                <div
                  key={rating.label}
                  className="rounded-xl border border-line bg-card p-3 text-center"
                >
                  <p className="text-sm font-bold text-ink">{rating.label}</p>
                  <p className="mt-1 text-xs tabular-nums text-ink-muted">{rating.interval}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-studio">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent" />
                {tr.library.studioPreviewTitle}
              </CardTitle>
              <Badge variant="accent">8 Çıktı Türü</Badge>
            </div>
            <CardDescription>
              Seçili PDF ders kaynaklarından tek tıkla üretilen aktif çalışma araçları:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tr.library.studioTools.map((tool) => (
                <div
                  key={tool.id}
                  className="rounded-xl border border-line bg-studio-tile p-2.5 text-left"
                >
                  <p className="text-xs font-semibold text-ink">{tool.title}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">{tool.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
