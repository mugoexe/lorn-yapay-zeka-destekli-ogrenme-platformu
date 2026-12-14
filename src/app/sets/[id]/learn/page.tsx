import { notFound } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getStudySessionDeck } from "@/features/study/service";
import { LearnSession } from "@/features/study/learn-session";

interface LearnPageProps {
  params: Promise<{ id: string }>;
}

export default async function LearnPage({ params }: LearnPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();

  let deck;
  try {
    deck = await getStudySessionDeck(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  return (
    <LearnSession
      setId={deck.setId}
      setTitle={deck.title}
      isAuthenticated={Boolean(actor)}
      initialCards={deck.cards}
    />
  );
}

