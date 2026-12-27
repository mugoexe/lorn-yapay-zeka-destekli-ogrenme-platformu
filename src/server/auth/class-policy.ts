import type { AuthenticatedActor } from "@/server/auth";

type Group = { ownerId: string; isStudyGroup: boolean };

export function canCreateClass(actor: AuthenticatedActor | null) {
  return actor?.role === "INSTRUCTOR" || actor?.role === "ADMIN";
}

export function canManageGroup(actor: AuthenticatedActor, group: Group) {
  return (
    actor.role === "ADMIN" ||
    (group.ownerId === actor.id && (group.isStudyGroup || canCreateClass(actor)))
  );
}

export function canAssign(actor: AuthenticatedActor, group: Group, member: boolean) {
  return canManageGroup(actor, group) || (group.isStudyGroup && member);
}

export function directoryEntry<T extends Group & { inviteCode: string }>(
  actor: AuthenticatedActor,
  group: T,
) {
  return { ...group, inviteCode: canManageGroup(actor, group) ? group.inviteCode : "" };
}
