import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { checkRateLimit } from "@/server/security/rate-limit";
import { AppError } from "@/server/auth/guards";
import { globalSearchQuerySchema } from "@/features/library/schemas";

export interface GlobalSearchHit {
  id: string;
  kind: "set" | "card" | "folder" | "notebook" | "note";
  title: string;
  subtitle: string;
  href: string;
}

export async function executeGlobalSearch(
  rawQuery: unknown,
  actor: AuthenticatedActor | null,
  rateKey?: string,
): Promise<GlobalSearchHit[]> {
  const parsed = globalSearchQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return [];
  }

  const rate = checkRateLimit(`search:${rateKey ?? actor?.id ?? "anon"}`, 40, 60_000);
  if (!rate.allowed) {
    throw new AppError(429, "RATE_LIMITED", "Çok sık arama isteği gönderildi.");
  }

  const q = parsed.data.q;

  const setAccessWhere = actor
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
    : { visibility: "PUBLIC" };

  const [sets, cards, folders, notebooks, notePages] = await Promise.all([
    db.studySet.findMany({
      where: {
        AND: [
          setAccessWhere,
          { OR: [{ title: { contains: q } }, { description: { contains: q } }] },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        title: true,
        _count: { select: { cards: true } },
      },
    }),
    db.flashcard.findMany({
      where: {
        studySet: setAccessWhere,
        OR: [{ term: { contains: q } }, { definition: { contains: q } }],
      },
      take: 6,
      select: {
        id: true,
        setId: true,
        term: true,
        definition: true,
        studySet: { select: { title: true } },
      },
    }),
    actor
      ? db.folder.findMany({
          where: { ownerId: actor.id, name: { contains: q } },
          take: 4,
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    db.notebook.findMany({
      where: {
        AND: [
          actor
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
          { title: { contains: q } },
        ],
      },
      take: 4,
      select: { id: true, title: true },
    }),
    actor
      ? db.notePage.findMany({
          where: {
            ownerId: actor.id,
            isArchived: false,
            OR: [
              { title: { contains: q } },
              {
                blocks: {
                  some: {
                    OR: [
                      { content: { contains: q } },
                      { propsJson: { contains: q } },
                    ],
                  },
                },
              },
            ],
          },
          orderBy: { updatedAt: "desc" },
          take: 4,
          select: { id: true, title: true, icon: true },
        })
      : Promise.resolve([]),
  ]);

  const hits: GlobalSearchHit[] = [
    ...sets.map((s) => ({
      id: s.id,
      kind: "set" as const,
      title: s.title,
      subtitle: `Bilgi Kartı Seti • ${s._count.cards} terim`,
      href: `/sets/${s.id}`,
    })),
    ...cards.map((c) => ({
      id: c.id,
      kind: "card" as const,
      title: c.term,
      subtitle: `${c.definition.slice(0, 70)} (${c.studySet.title})`,
      href: `/sets/${c.setId}`,
    })),
    ...folders.map((f) => ({
      id: f.id,
      kind: "folder" as const,
      title: f.name,
      subtitle: "Klasör",
      href: `/library?tab=flashcards&folderId=${f.id}`,
    })),
    ...notebooks.map((n) => ({
      id: n.id,
      kind: "notebook" as const,
      title: n.title,
      subtitle: "AI Kaynak Defteri",
      href: `/notebooks/${n.id}`,
    })),
    ...notePages.map((p) => ({
      id: p.id,
      kind: "note" as const,
      title: `${p.icon} ${p.title}`,
      subtitle: "Kişisel Not Sayfası",
      href: `/notes/${p.id}`,
    })),
  ];

  return hits.slice(0, 15);
}

