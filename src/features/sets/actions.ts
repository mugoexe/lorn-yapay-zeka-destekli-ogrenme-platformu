"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  createStudySetForUser,
  deleteStudySetForUser,
  updateStudySetForUser,
} from "@/features/sets/service";
import type { ActionResponse } from "@/features/auth/actions";

export async function createStudySetAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string }>> {
  try {
    const created = await createStudySetForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    revalidatePath("/progress");
    return { ok: true, data: { id: created.id } };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Bilgi kartı seti oluşturulamadı." };
  }
}

export async function updateStudySetAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string }>> {
  try {
    const updated = await updateStudySetForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    revalidatePath("/progress");
    revalidatePath(`/sets/${updated.id}`);
    return { ok: true, data: { id: updated.id } };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Bilgi kartı seti güncellenemedi." };
  }
}

export async function deleteStudySetAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await deleteStudySetForUser(rawInput);
    revalidatePath("/");
    revalidatePath("/library");
    revalidatePath("/progress");
    return { ok: true };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Bilgi kartı seti silinemedi." };
  }
}

