"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import { saveTestAttemptForUser } from "@/features/test-engine/service";
import type { ActionResponse } from "@/features/auth/actions";

export async function saveTestAttemptAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; scorePercent: number }>> {
  try {
    const attempt = await saveTestAttemptForUser(rawInput);
    revalidatePath("/library");
    revalidatePath(`/sets/${attempt.setId}`);
    return {
      ok: true,
      data: { id: attempt.id, scorePercent: attempt.scorePercent },
    };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Sınav sonucu kaydedilemedi." };
  }
}

