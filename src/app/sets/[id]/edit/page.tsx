import { canCreateClass } from "@/server/auth/class-policy";
import { notFound, redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import type { SetVisibility } from "@/features/library/schemas";
import { getStudySetDetailForActor } from "@/features/sets/service";
import { SetEditor } from "@/features/sets/set-editor";

interface EditSetPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSetPage({ params }: EditSetPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  let studySet;
  try {
    studySet = await getStudySetDetailForActor(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  if (studySet.ownerId !== actor.id && actor.role !== "ADMIN") {
    notFound();
  }

  const [folders, classes] = await Promise.all([
    db.folder.findMany({
      where: { ownerId: actor.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.classGroup.findMany({
      where: {
        OR: [
          ...(canCreateClass(actor) ? [{ ownerId: actor.id }] : []),
          { isStudyGroup: true, members: { some: { userId: actor.id } } },
        ],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <SetEditor
      mode="edit"
      setId={studySet.id}
      initialTitle={studySet.title}
      initialDescription={studySet.description ?? ""}
      initialVisibility={studySet.visibility as SetVisibility}
      initialFolderId={studySet.folderId}
      initialClassId={studySet.classId}
      initialCards={studySet.cards.map((c) => ({
        id: c.id,
        term: c.term,
        definition: c.definition,
        hint: c.hint ?? "",
      }))}
      folders={folders}
      classes={classes}
    />
  );
}
