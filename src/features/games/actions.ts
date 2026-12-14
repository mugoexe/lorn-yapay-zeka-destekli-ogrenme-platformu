"use server";

import { revalidatePath } from "next/cache";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import type { GameMode } from "@/features/games/engine";
import {
  getSetLeaderboard,
  saveGameScoreForUser,
  type LeaderboardEntry,
} from "@/features/games/service";
import type { ActionResponse } from "@/features/auth/actions";

export async function saveGameScoreAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; leaderboard: LeaderboardEntry[] }>> {
  try {
    const saved = await saveGameScoreForUser(rawInput);
    const actor = await getOptionalActor();
    const leaderboard = await getSetLeaderboard(saved.setId, saved.mode as GameMode, actor);
    revalidatePath("/games");
    revalidatePath("/library");
    return {
      ok: true,
      data: { id: saved.id, leaderboard },
    };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Oyun skoru kaydedilemedi." };
  }
}

