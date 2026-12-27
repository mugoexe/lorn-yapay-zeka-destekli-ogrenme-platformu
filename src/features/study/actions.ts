"use server";
import { recheckFor } from "./recheck";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import { recordCardSm2Review } from "@/features/study/service";
import type { ActionResponse } from "@/features/auth/actions";

export interface Sm2ReviewActionResult {
  cardId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  intervalLabel: string;
  dailyStreak: number;
}

export async function rateStudyCardAction(
  rawInput: unknown,
): Promise<ActionResponse<Sm2ReviewActionResult>> {
  try {
    if (!rawInput || typeof rawInput !== "object" || !("eventId" in rawInput) || !rawInput.eventId)
      throw new AppError(400, "INVALID", "Tekrar kimliği eksik.");
    const result = await recordCardSm2Review(rawInput);
    revalidatePath("/library");
    revalidatePath("/progress");
    revalidatePath("/today");
    revalidatePath(`/sets/${result.setId}`);
    return {
      ok: true,
      data: {
        cardId: result.cardId,
        easeFactor: result.easeFactor,
        intervalDays: result.intervalDays,
        repetitions: result.repetitions,
        nextReviewAt: result.nextReviewAt,
        intervalLabel: result.intervalLabel,
        dailyStreak: result.dailyStreak,
      },
    };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Çalışma ilerlemesi kaydedilemedi." };
  }
}

export async function checkAction(raw: unknown) {
  try {
    const result = await recheckFor(raw);
    revalidatePath("/today");
    return result;
  } catch (e) {
    return { message: e instanceof AppError ? e.message : "Kontrol kaydedilemedi." };
  }
}
