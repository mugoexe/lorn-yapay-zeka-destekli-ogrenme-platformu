import { notFound, redirect } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import {
  getNotePageDetailForUser,
  listUserNotePages,
} from "@/features/notes/service";
import { NoteWorkspaceView } from "@/features/notes/note-workspace-view";

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  const { id } = await params;

  try {
    const [pageDetail, allPages] = await Promise.all([
      getNotePageDetailForUser(id, actor),
      listUserNotePages(actor),
    ]);

    return <NoteWorkspaceView initialPage={pageDetail} allPages={allPages} />;
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }
}
