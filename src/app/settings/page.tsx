import { redirect } from "next/navigation";
import { getOptionalActor } from "@/server/auth/guards";
import { getUserAccountSettings } from "@/features/account/service";
import {
  canActorManageDesktop,
  getDesktopManagerStatus,
} from "@/features/desktop/service";
import { SettingsView } from "@/features/account/settings-view";

export default async function SettingsPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  const [profile, desktopStatus] = await Promise.all([
    getUserAccountSettings(actor),
    canActorManageDesktop(actor)
      ? getDesktopManagerStatus(actor)
      : Promise.resolve(null),
  ]);

  return (
    <SettingsView
      profile={{
        ...profile,
        createdAt: profile.createdAt.toISOString(),
      }}
      desktopStatus={desktopStatus}
    />
  );
}
