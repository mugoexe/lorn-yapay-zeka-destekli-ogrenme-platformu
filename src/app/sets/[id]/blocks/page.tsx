import { notFound } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getStudySetDetailForActor } from "@/features/sets/service";
import { getSetLeaderboard } from "@/features/games/service";
import { LazyBlocksGame } from "@/features/games/lazy-games";

interface BlocksPageProps {
  params: Promise<{ id: string }>;
}

export default async function BlocksPage({ params }: BlocksPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();

  let studySet;
  let leaderboard;
  try {
    [studySet, leaderboard] = await Promise.all([
      getStudySetDetailForActor(id, actor),
      getSetLeaderboard(id, "BLOCKS", actor),
    ]);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  return (
    <LazyBlocksGame
      setId={studySet.id}
      setTitle={studySet.title}
      isAuthenticated={Boolean(actor)}
      cards={studySet.cards.map((c) => ({ id: c.id, term: c.term, definition: c.definition }))}
      initialLeaderboard={leaderboard}
    />
  );
}

