import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { getUserAccountSettings } from "@/features/account/service";
import { SettingsView } from "@/features/account/settings-view";

export default async function SettingsPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  const profile = await getUserAccountSettings(actor);

  return (
    <SettingsView
      profile={{
        ...profile,
        createdAt: profile.createdAt.toISOString(),
      }}
    />
  );
}

