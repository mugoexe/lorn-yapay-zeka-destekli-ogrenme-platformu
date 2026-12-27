import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import type { Proof } from "@/features/notebook-studio/evidence";

export async function liveProofs(
  cards: { id: string; evidenceJson: string | null }[],
  actor: AuthenticatedActor | null,
) {
  const values = new Map<string, Proof>();
  for (const card of cards) {
    if (card.evidenceJson) values.set(card.id, JSON.parse(card.evidenceJson));
  }
  if (!values.size) return values;
  const rows = await db.sourceChunk.findMany({
    where: {
      id: { in: Array.from(values.values(), (p) => p.chunkId) },
      source: {
        isSelected: true,
        notebook:
          actor?.role === "ADMIN"
            ? {}
            : {
                OR: [
                  { visibility: "PUBLIC" },
                  ...(actor
                    ? [
                        { ownerId: actor.id },
                        {
                          visibility: "CLASS_ONLY",
                          classGroup: { members: { some: { userId: actor.id } } },
                        },
                      ]
                    : []),
                ],
              },
      },
    },
    select: {
      id: true,
      sourceId: true,
      pageNumber: true,
      source: { select: { contentHash: true } },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const [id, p] of values) {
    const r = byId.get(p.chunkId);
    if (
      !r ||
      r.pageNumber !== p.pageNumber ||
      r.sourceId !== p.sourceId ||
      r.source.contentHash !== p.version
    )
      values.delete(id);
  }
  return values;
}
