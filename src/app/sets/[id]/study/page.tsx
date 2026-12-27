import { notFound } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getStudySessionDeck } from "@/features/study/service";
import { FlashcardSession } from "@/features/study/flashcard-session";

interface StudyPageProps {
  searchParams: Promise<{ due?: string; focus?: string }>;
  params: Promise<{ id: string }>;
}

export default async function StudyPage({ params, searchParams }: StudyPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();
  const filters = await searchParams;

  let deck;
  try {
    deck = await getStudySessionDeck(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  const weak =
    filters.focus === "weak"
      ? deck.cards.filter((c) => c.sm2.lastRating !== null && c.sm2.lastRating <= 1)
      : [];
  return (
    <FlashcardSession
      setId={deck.setId}
      setTitle={deck.title}
      isAuthenticated={Boolean(actor)}
      onlyScheduled={filters.due === "1"}
      initialCards={weak.length ? weak : deck.cards}
    />
  );
}
