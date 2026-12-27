import { notFound, redirect } from "next/navigation";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getClassDetailForUser } from "@/features/social/service";
import { ClassDetailView } from "@/features/social/class-detail-view";

interface ClassDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ClassDetailPage({ params }: ClassDetailPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  let detail;
  try {
    detail = await getClassDetailForUser(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  return (
    <ClassDetailView
      group={detail.group}
      isOwner={detail.isOwner}
      canLeave={detail.canLeave}
      canAssign={detail.canAssign}
      members={detail.members}
      studySets={detail.studySets}
      notebooks={detail.notebooks}
      assignableSets={detail.assignableSets}
      assignableNotebooks={detail.assignableNotebooks}
    />
  );
}
