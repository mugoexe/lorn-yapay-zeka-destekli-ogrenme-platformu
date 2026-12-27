"use server";

import { revalidatePath } from "next/cache";
import { notebookTopics } from "./memory";
import { AppError, requireAuth } from "@/server/auth/guards";
import {
  addPastedSourceForUser,
  addWebOrYouTubeSourceForUser,
  askNotebookQuestionForUser,
  createNotebookForUser,
  deleteNotebookSourceForUser,
  generateNotebookSummaryForUser,
  toggleAllNotebookSourcesForUser,
  toggleMessageSavedNoteForUser,
  toggleNotebookSourceForUser,
  type NotebookMessageItem,
} from "@/features/notebook-studio/service";
import {
  listNotebookStudioArtifacts,
  approveDeck,
  generateStudioArtifactForUser,
  type StudioArtifactItem,
} from "@/features/notebook-studio/studio-service";
import type { ActionResponse } from "@/features/auth/actions";

function formatError(err: unknown, fallback: string): ActionResponse<never> {
  if (err instanceof AppError) {
    return { ok: false, error: err.message };
  }
  return { ok: false, error: fallback };
}

export async function createNotebookAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string }>> {
  try {
    const nb = await createNotebookForUser(rawInput);
    revalidatePath("/notebooks");
    revalidatePath("/library");
    return { ok: true, data: { id: nb.id } };
  } catch (err) {
    return formatError(err, "Not defteri oluşturulamadı.");
  }
}

export async function addPastedSourceAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; title: string }>> {
  try {
    const src = await addPastedSourceForUser(rawInput);
    revalidatePath("/notebooks");
    return { ok: true, data: { id: src.id, title: src.title } };
  } catch (err) {
    return formatError(err, "Kaynak eklenemedi.");
  }
}

export async function addWebOrYouTubeSourceAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; title: string }>> {
  try {
    const src = await addWebOrYouTubeSourceForUser(rawInput);
    revalidatePath("/notebooks");
    return { ok: true, data: { id: src.id, title: src.title } };
  } catch (err) {
    return formatError(err, "Web veya YouTube kaynağı eklenemedi.");
  }
}

export async function toggleNotebookSourceAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await toggleNotebookSourceForUser(rawInput);
    return { ok: true };
  } catch (err) {
    return formatError(err, "Kaynak seçimi güncellenemedi.");
  }
}

export async function toggleAllNotebookSourcesAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await toggleAllNotebookSourcesForUser(rawInput);
    return { ok: true };
  } catch (err) {
    return formatError(err, "Toplu kaynak seçimi güncellenemedi.");
  }
}

export async function deleteNotebookSourceAction(rawInput: unknown): Promise<ActionResponse> {
  try {
    await deleteNotebookSourceForUser(rawInput);
    return { ok: true };
  } catch (err) {
    return formatError(err, "Kaynak silinemedi.");
  }
}

export async function generateNotebookSummaryAction(rawInput: unknown): Promise<
  ActionResponse<{
    message: NotebookMessageItem;
    cacheHit: boolean;
    model: string;
    subject?: string | null;
  }>
> {
  try {
    const res = await generateNotebookSummaryForUser(rawInput);
    return { ok: true, data: res };
  } catch (err) {
    return formatError(err, "Ders özeti üretilemedi.");
  }
}

export async function askNotebookQuestionAction(rawInput: unknown): Promise<
  ActionResponse<{
    message: NotebookMessageItem;
    cacheHit: boolean;
    model: string;
    route: import("@/server/ai/provider").AnswerRoute;
    trace?: import("@/server/ai/agent").Trace;
    subject?: string | null;
  }>
> {
  try {
    const res = await askNotebookQuestionForUser(rawInput);
    return { ok: true, data: res };
  } catch (err) {
    return formatError(err, "Sorunuz yanıtlanamadı.");
  }
}

export async function toggleMessageSavedNoteAction(
  rawInput: unknown,
): Promise<ActionResponse<{ id: string; isSavedNote: boolean }>> {
  try {
    const res = await toggleMessageSavedNoteForUser(rawInput);
    return { ok: true, data: res };
  } catch (err) {
    return formatError(err, "Not kaydı güncellenemedi.");
  }
}

export async function generateStudioArtifactAction(
  rawInput: unknown,
): Promise<
  ActionResponse<{ artifact: StudioArtifactItem; reusedFromHistory: boolean; production?: string }>
> {
  try {
    const res = await generateStudioArtifactForUser(rawInput);
    revalidatePath("/library");
    revalidatePath("/notebooks");
    return { ok: true, data: res };
  } catch (err) {
    return formatError(err, "Studio materyali üretilemedi.");
  }
}

export async function approveDeckAction(
  id: string,
  indices: number[],
  pairs: unknown = [],
): Promise<ActionResponse<string>> {
  try {
    const data = await approveDeck(id, indices, undefined, pairs);
    revalidatePath("/library");
    revalidatePath("/today");
    return { ok: true, data };
  } catch (e) {
    return formatError(e, "Taslak kaydedilemedi.");
  }
}

export async function topicAction(notebookId: string, forget = false) {
  try {
    if (typeof notebookId !== "string" || !notebookId || typeof forget !== "boolean") throw Error();
    return {
      ok: true as const,
      topics: await notebookTopics(notebookId, await requireAuth(), forget),
    };
  } catch {
    return { ok: false as const, topics: [] };
  }
}

export async function olderArtifactsAction(notebookId: string, before: string) {
  if (typeof notebookId !== "string" || typeof before !== "string" || !before) throw Error();
  return listNotebookStudioArtifacts(notebookId, await requireAuth(), before);
}

export async function attemptAction(input: unknown) {
  try {
    const { updateAttempt } = await import("./attempt");
    const result = await updateAttempt(input);
    if (result.setId) {
      revalidatePath("/today");
      revalidatePath("/library");
    }
    return { ok: true as const, data: result };
  } catch (e) {
    return {
      ok: false as const,
      error: e instanceof AppError ? e.message : "Test kaydedilemedi. Bağlantıyı kontrol et.",
    };
  }
}
