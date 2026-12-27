import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { todayFor } from "@/features/study/today";
import { Today } from "./today";
export default async function Page() {
  const actor = await getOptionalActor();
  if (!actor) redirect("/login");
  return <Today user={actor.id} data={await todayFor(actor)} />;
}
