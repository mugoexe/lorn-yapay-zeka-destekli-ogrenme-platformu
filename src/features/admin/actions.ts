"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  moderatePublicResourceByAdmin,
  updateUserRoleAndQuotaByAdmin,
} from "@/features/admin/service";

export async function adminUpdateUserAction(rawInput: unknown) {
  try {
    const data = await updateUserRoleAndQuotaByAdmin(rawInput);
    revalidatePath("/admin");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Kullanıcı güncellenemedi." };
  }
}

export async function adminModerateResourceAction(rawInput: unknown) {
  try {
    const data = await moderatePublicResourceByAdmin(rawInput);
    revalidatePath("/admin");
    revalidatePath("/library");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Moderasyon işlemi uygulanamadı." };
  }
}

