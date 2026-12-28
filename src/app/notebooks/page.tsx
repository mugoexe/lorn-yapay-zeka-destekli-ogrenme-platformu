import Link from "next/link";
import { BookOpen } from "lucide-react";
import { db } from "@/server/db";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { CreateNotebookButton } from "@/features/notebook-studio/create-notebook-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export default async function NotebooksListPage() {
  const actor = await getOptionalActor();

  const notebooks = await db.notebook.findMany({
    where: actor
      ? {
          OR: [
            { ownerId: actor.id },
            { visibility: "PUBLIC" },
            {
              visibility: "CLASS_ONLY",
              classGroup: { members: { some: { userId: actor.id } } },
            },
          ],
        }
      : { visibility: "PUBLIC" },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: {
      id: true,
      title: true,
      description: true,
      updatedAt: true,
      owner: { select: { name: true } },
      _count: {
        select: { sources: true, messages: { where: { actorId: actor?.id ?? "anonymous" } } },
      },
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {tr.notebook.listHeading}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">{tr.notebook.listSubtitle}</p>
        </div>
        <CreateNotebookButton isAuthenticated={Boolean(actor)} />
      </div>

      {notebooks.length === 0 ? (
        <Card className="p-10 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-accent" />
          <h2 className="mt-3 text-lg font-bold">Henüz AI Kaynak Defteri Oluşturulmadı</h2>
          <p className="mt-1 text-sm text-ink-muted">
            İlk kaynak defterinizi açarak PDF ders notlarınızı yüklemeye başlayın.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {notebooks.map((nb) => (
            <Link className="min-w-0" key={nb.id} href={`/notebooks/${nb.id}`}>
              <Card className="flex h-full flex-col justify-between gap-4 p-5 hover:bg-card-hover">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-ink">{nb.title}</h2>
                    {nb.description ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">{nb.description}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 items-center justify-between text-xs text-ink-muted">
                  <span>
                    {nb._count.sources} kaynak • {nb.owner.name}
                  </span>
                  <Badge variant="accent">3 Sütunlu Stüdyo</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
