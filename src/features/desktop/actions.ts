"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  scheduleRestore,
  checkRemoteGithubUpdates,
  createWorkspaceDatabaseBackup,
  getDesktopManagerStatus,
  installDesktopMenuShortcutForUser,
  triggerLocalAppUpgrade,
} from "./service";

function fail(err: unknown) {
  if (err instanceof AppError) {
    return { ok: false as const, error: err.message };
  }
  return {
    ok: false as const,
    error: "Masaüstü yönetim işlemi sırasında beklenmeyen bir hata oluştu.",
  };
}

export async function refreshDesktopStatusAction() {
  try {
    const data = await getDesktopManagerStatus();
    return { ok: true as const, data };
  } catch (err) {
    return fail(err);
  }
}

export async function createWorkspaceBackupAction() {
  try {
    const backup = await createWorkspaceDatabaseBackup();
    revalidatePath("/settings");
    return { ok: true as const, data: backup };
  } catch (err) {
    return fail(err);
  }
}

export async function checkGithubUpdatesAction() {
  try {
    const result = await checkRemoteGithubUpdates();
    return { ok: true as const, data: result };
  } catch (err) {
    return fail(err);
  }
}

export async function triggerAppUpgradeAction(rawInput: unknown) {
  try {
    const result = await triggerLocalAppUpgrade(rawInput);
    revalidatePath("/settings");
    return { ok: true as const, data: result };
  } catch (err) {
    return fail(err);
  }
}

export async function installDesktopShortcutAction() {
  try {
    const result = await installDesktopMenuShortcutForUser();
    revalidatePath("/settings");
    return { ok: true as const, data: result };
  } catch (err) {
    return fail(err);
  }
}

export async function scheduleRestoreAction(file: string | null) {
  try {
    await scheduleRestore(file);
    revalidatePath("/settings");
    return { ok: true as const };
  } catch (err) {
    return fail(err);
  }
}
