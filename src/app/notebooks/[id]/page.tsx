import { notFound } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getNotebookWorkspaceData } from "@/features/notebook-studio/service";
import { NotebookWorkspace } from "@/features/notebook-studio/notebook-workspace";

interface NotebookDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function NotebookDetailPage({ params }: NotebookDetailPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();

  let workspace;
  try {
    workspace = await getNotebookWorkspaceData(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  const canEdit = Boolean(actor && (actor.id === workspace.ownerId || actor.role === "ADMIN"));

  return (
    <NotebookWorkspace
      notebookId={workspace.id}
      title={workspace.title}
      description={workspace.description}
      canEdit={canEdit}
      initialSources={workspace.sources}
      initialMessages={workspace.messages}
    />
  );
}

