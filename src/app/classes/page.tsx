import { canCreateClass } from "@/server/auth/class-policy";
import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { listClassesOrGroupsForUser } from "@/features/social/service";
import { ClassDirectoryView } from "@/features/social/class-directory-view";

export default async function ClassesPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  const items = await listClassesOrGroupsForUser(false, actor);
  return (
    <ClassDirectoryView
      canCreateClass={canCreateClass(actor)}
      isStudyGroup={false}
      actorId={actor.id}
      items={items}
    />
  );
}
