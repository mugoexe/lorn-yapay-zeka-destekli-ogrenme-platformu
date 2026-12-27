import { canCreateClass } from "@/server/auth/class-policy";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getOptionalActor } from "@/server/auth/guards";
import { SetEditor } from "@/features/sets/set-editor";

export default async function NewSetPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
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

  return <SetEditor mode="create" folders={folders} classes={classes} />;
}
