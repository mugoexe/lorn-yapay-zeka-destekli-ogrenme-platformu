"use server";
import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import { startExam, saveTestAttemptForUser } from "./service";
export async function startExamAction(setId: string, config: unknown) {
  try {
    return { data: await startExam(setId, config) };
  } catch (e) {
    return { error: e instanceof AppError ? e.message : "Sınav başlatılamadı." };
  }
}
export async function saveTestAttemptAction(input: unknown) {
  try {
    const data = await saveTestAttemptForUser(input);
    for (const path of ["/today", "/library", "/progress", "/sets/" + data.setId])
      revalidatePath(path);
    return { data };
  } catch (e) {
    return { error: e instanceof AppError ? e.message : "Sınav kaydedilemedi." };
  }
}
