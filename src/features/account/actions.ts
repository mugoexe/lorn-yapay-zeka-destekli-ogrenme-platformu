"use server";

import { revalidatePath } from "next/cache";
import { signOut } from "@/server/auth";
import { AppError } from "@/server/auth/guards";
import {
  deleteUserAccountKvkk,
  discoverLocalOllamaModelsForUser,
  updateUserAiProviderSettings,
  updateUserProfile,
  verifyUserAiProviderSettings,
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

export async function updateUserAiSettingsAction(rawInput: unknown) {
  try {
    const data = await updateUserAiProviderSettings(rawInput);
    revalidatePath("/settings");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "AI sağlayıcı ayarları kaydedilemedi." };
  }
}

export async function discoverLocalOllamaModelsAction(
  rawBaseUrl?: string,
  automatic = true,
  model = "",
) {
  try {
    const data = await discoverLocalOllamaModelsForUser(rawBaseUrl, undefined, automatic, model);
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Yerel Ollama servisi taranamadı." };
  }
}

export async function verifyUserAiSettingsAction(rawInput: unknown) {
  try {
    const data = await verifyUserAiProviderSettings(undefined, rawInput);
    return { ok: true, data };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "AI bağlantısı doğrulanamadı." };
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
