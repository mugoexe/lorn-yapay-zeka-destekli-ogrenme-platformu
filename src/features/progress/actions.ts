"use server";
import { z } from "zod";
import { requireAuth, AppError } from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { resolveUserAiConfig, invokeStructuredJsonWithConfig } from "@/server/ai/runtime-client";
import { assertAndRecordAiQuota } from "@/server/ai/provider";
import { localPlan, progressFor } from "./service";

export async function coachPlan(
  minutes: number,
): Promise<
  | { error: string; id?: never; steps?: never; source?: never }
  | { id: string; steps: string[]; source: string; error?: never }
> {
  const actor = await requireAuth();
  if (![5, 15, 30].includes(minutes)) return { error: "Süreyi yeniden seçin." };
  if (!checkRateLimit("coach:" + actor.id, 8, 60000).allowed)
    return { error: "Bir dakika sonra yeniden deneyin." };
  const { topics, latest } = await progressFor(actor);
  const topic =
    topics[0] ?? (latest && { ...latest, weak: 0, seen: 0, accuracy: null, questions: 0 });
  if (!topic) return { error: "Önce bir set oluşturun." };
  const fallback = {
    steps: localPlan(topic, minutes),
    source: "Yerel çalışma planı",
    id: topic.id,
  };
  try {
    const cfg = await resolveUserAiConfig(actor.id);
    if (cfg.modelLabel === "lorn-local-rag-v2") return fallback;
    await assertAndRecordAiQuota(
      actor.id,
      "STUDY_COACH",
      cfg.modelLabel,
      false,
      120,
      150,
      cfg.usesSystemQuota,
    );
    const { weak, seen, accuracy, questions } = topic;
    const raw = await invokeStructuredJsonWithConfig(
      cfg,
      'Bir çalışma koçusun. Öğrencinin verilerine göre iki alıştırma seç. Zor kartlarda recall, düşük test başarısında compare, diğer durumlarda teach tercih et. İkinci etkinlik için kısa sürelerde check, uzun sürelerde example tercih et. Yalnızca JSON döndür. Örnek {"practice":"recall","finish":"check"}. practice seçenekleri recall, compare, teach. finish seçenekleri check, example.',
      JSON.stringify({
        minutes,
        weakCards: weak,
        reviewedCards: seen,
        testPercent: accuracy,
        questions,
      }),
      AbortSignal.timeout(15000),
    );
    // The model can choose a method, never author claims about student history.
    const choice = z
      .object({
        practice: z.enum(["recall", "compare", "teach"]),
        finish: z.enum(["check", "example"]),
      })
      .strict()
      .parse(JSON.parse(raw ?? "null"));
    const first = {
      recall: weak
        ? "Zor kartların tanımlarını kapat. Her birini kendi cümlelerinle hatırla."
        : "Terimleri sırayla oku ve tanımına bakmadan her birini açıkla.",
      compare: "Bir kavram seç. Onu benzer bir kavramdan ayıran iki özelliği yaz.",
      teach: "Bir kart seç ve konuyu ilk kez duyan bir arkadaşına anlatır gibi açıkla.",
    };
    const last = {
      check: "Yanıtını kartın tanımıyla karşılaştır. Eksik kalan noktayı yazıp yeniden dene.",
      example:
        "Kavramın günlük hayatta kullanıldığı bir örnek ver. Örneğin tanımla tutarlı olup olmadığını kontrol et.",
    };
    const end = Math.round(minutes / 5);
    return {
      steps: [
        `${minutes - end} dakika • ${first[choice.practice]}`,
        `${end} dakika • ${last[choice.finish]}`,
      ],
      source: "Yapay zekâ koçu",
      id: topic.id,
    };
  } catch (error) {
    return {
      ...fallback,
      source:
        error instanceof AppError && error.statusCode === 429
          ? "AI kotası doldu · Yerel çalışma planı"
          : "Model yanıt vermedi · Yerel çalışma planı",
    };
  }
}
