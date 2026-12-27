import { notFound } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getStudySetDetailForActor } from "@/features/sets/service";
import { TestSession } from "@/features/test-engine/test-session";

interface TestPageProps {
  params: Promise<{ id: string }>;
}

export default async function TestPage({ params }: TestPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();

  let studySet;
  try {
    studySet = await getStudySetDetailForActor(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  return (
    <TestSession
      setId={studySet.id}
      setTitle={studySet.title}
      isAuthenticated={Boolean(actor)}
      count={studySet.cards.length}
      cards={actor?[]:studySet.cards.map((c) => ({
        id: c.id,
        term: c.term,
        definition: c.definition,
        hint: c.hint,
      }))}
    />
  );
}

