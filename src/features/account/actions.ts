"use server";

import { revalidatePath } from "next/cache";
import { signOut } from "@/server/auth";
import { AppError } from "@/server/auth/guards";
import {
  deleteUserAccountKvkk,
  updateUserProfile,
} from "@/features/account/service";

export async function updateUserProfileAction(rawInput: unknown) {
  try {
    const data = await updateUserProfile(rawInput);
    revalidatePath("/settings");
    revalidatePath("/library");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Profil güncellenemedi." };
  }
}

export async function deleteUserAccountKvkkAction(rawInput: unknown) {
  try {
    await deleteUserAccountKvkk(rawInput);
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Hesap silme işlemi tamamlanamadı." };
  }

  try {
    await signOut({ redirect: false });
  } catch {
    // Oturum çerezi bağlamı dışındaysa yoksay
  }

  return { ok: true };
}

