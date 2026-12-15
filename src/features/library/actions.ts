"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  createClassGroupForUser,
  createFolderForUser,
  deleteClassGroupForUser,
  deleteFolderForUser,
  toggleFolderPinForUser,
  updateFolderForUser,
} from "@/features/library/service";
import type { ActionResponse } from "@/features/auth/actions";

function handleActionError(err: unknown): ActionResponse<never> {
  if (err instanceof AppError) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: "İşlem sırasında bir hata oluştu." };
}

export async function createFolderAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; name: string }>> {
  try {
    const folder = await createFolderForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    return { ok: true, data: { id: folder.id, name: folder.name } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateFolderAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string }>> {
  try {
    const folder = await updateFolderForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    return { ok: true, data: { id: folder.id } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function toggleFolderPinAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; isPinned: boolean }>> {
  try {
    const folder = await toggleFolderPinForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    return { ok: true, data: { id: folder.id, isPinned: folder.isPinned } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteFolderAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await deleteFolderForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    return { ok: true };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createClassGroupAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; inviteCode: string }>> {
  try {
    const group = await createClassGroupForUser(rawInput);
    revalidatePath("/library");
    revalidatePath("/classes");
    revalidatePath("/groups");
    return { ok: true, data: { id: group.id, inviteCode: group.inviteCode } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteClassGroupAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await deleteClassGroupForUser(rawInput);
    revalidatePath("/library");
    revalidatePath("/classes");
    revalidatePath("/groups");
    return { ok: true };
  } catch (err) {
    return handleActionError(err);
  }
}

