"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  assignResourceToClass,
  joinClassByInviteCode,
  leaveClassGroup,
} from "@/features/social/service";
import {
  cloneSharedResourceToLibrary,
  enableResourceShareLink,
} from "@/features/social/share-service";
import {
  markAllNotificationsReadForUser,
  markNotificationReadForUser,
} from "@/features/social/notifications-service";

export interface ActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

function handleActionError<T>(err: unknown): ActionResult<T> {
  if (err instanceof AppError) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: "Beklenmeyen bir sunucu hatası oluştu." };
}

export async function joinClassByCodeAction(rawInput: unknown) {
  try {
    const data = await joinClassByInviteCode(rawInput);
    revalidatePath("/classes");
    revalidatePath("/groups");
    revalidatePath("/library");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{
      classId: string;
      name: string;
      isStudyGroup: boolean;
      alreadyMember: boolean;
    }>(err);
  }
}

export async function leaveClassGroupAction(rawInput: unknown) {
  try {
    const data = await leaveClassGroup(rawInput);
    revalidatePath("/classes");
    revalidatePath("/groups");
    revalidatePath("/library");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{ leftClassId: string }>(err);
  }
}

export async function assignResourceToClassAction(rawInput: unknown) {
  try {
    const data = await assignResourceToClass(rawInput);
    revalidatePath(`/classes/${data.classId}`);
    revalidatePath("/notifications");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{
      classId: string;
      resourceType: "SET" | "NOTEBOOK";
      resourceId: string;
      resourceTitle: string;
    }>(err);
  }
}

export async function enableShareLinkAction(rawInput: unknown) {
  try {
    const data = await enableResourceShareLink(rawInput);
    revalidatePath("/library");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{
      shareToken: string;
      sharePath: string;
      visibility: "CLASS_ONLY" | "PUBLIC";
    }>(err);
  }
}

export async function cloneSharedResourceAction(rawInput: unknown) {
  try {
    const data = await cloneSharedResourceToLibrary(rawInput);
    revalidatePath("/library");
    revalidatePath("/notebooks");
    revalidatePath("/notifications");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{
      resourceType: "SET" | "NOTEBOOK";
      clonedId: string;
      redirectUrl: string;
      title: string;
    }>(err);
  }
}

export async function markNotificationReadAction(rawInput: unknown) {
  try {
    const data = await markNotificationReadForUser(rawInput);
    revalidatePath("/notifications");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{ id: string; isRead: boolean }>(err);
  }
}

export async function markAllNotificationsReadAction() {
  try {
    const data = await markAllNotificationsReadForUser();
    revalidatePath("/notifications");
    return { ok: true, data };
  } catch (err) {
    return handleActionError<{ updatedCount: number }>(err);
  }
}

