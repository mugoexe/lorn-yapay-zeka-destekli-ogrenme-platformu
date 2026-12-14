import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { db } from "@/server/db";
import { getEnv } from "@/server/env";
import { AppError } from "@/server/auth/guards";
import {
  buildAiCacheKey,
  getCachedAiResponse,
  setCachedAiResponse,
} from "@/server/ai/cache";
import {
  buildGroundedRagQaSystemPrompt,
  buildGroundedSummarySystemPrompt,
  buildSocraticSystemPrompt,
  NOTEBOOK_PROMPT_VERSION,
  sanitizeUntrustedChunkText,
  wrapChunksInSourceContextXml,
  type PromptChunkContext,
} from "@/server/ai/prompts/notebook";

export const groundedAiOutputSchema = z
  .object({
    answerMarkdown: z.string().min(1).max(16_000),
    usedCitationIndices: z.array(z.number().int().min(1).max(30)).max(20),
  })
  .strict();

export interface CitationItem {
  index: number;
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  pageNumber: number;
  excerpt: string;
}

export interface GroundedRagResponse {
  answerMarkdown: string;
  citations: CitationItem[];
  cacheHit: boolean;
  model: string;
}

export async function assertAndRecordAiQuota(
  userId: string,
  feature: string,
  model: string,
  cacheHit: boolean,
  promptTokens: number = 0,
  completionTokens: number = 0,
): Promise<void> {
  const env = getEnv();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  if (!cacheHit) {
    const [usedToday, user] = await Promise.all([
      db.aiUsageLog.count({
        where: {
          userId,
          cacheHit: false,
          createdAt: { gte: startOfDay },
        },
      }),
      db.user.findUnique({
        where: { id: userId },
        select: { aiDailyLimit: true, role: true },
      }),
    ]);

    const limit = user?.aiDailyLimit ?? env.AI_DAILY_QUOTA;
    if (user?.role !== "ADMIN" && usedToday >= limit) {
      throw new AppError(
        429,
        "AI_QUOTA_EXCEEDED",
        `Günlük yapay zekâ kullanım kotanız (${limit}) doldu. Yarın sıfırlanacaktır.`,
      );
    }
  }

  await db.aiUsageLog.create({
    data: {
      userId,
      feature,
      model,
      promptTokens,
      completionTokens,
      cacheHit,
    },
  });
}

function buildLocalDeterministicSummary(chunks: readonly PromptChunkContext[]): {
  answerMarkdown: string;
  usedCitationIndices: number[];
} {
  const lines: string[] = ["### Seçili Kaynaklardan Yapılandırılmış Ders Özeti", ""];
  const used: number[] = [];

  chunks.slice(0, 6).forEach((chunk) => {
    const cleaned = sanitizeUntrustedChunkText(chunk.content);
    const sentences = cleaned
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18);
    const highlight = (sentences[0] ?? cleaned).slice(0, 240);
    const secondary = sentences[1] ? ` ${sentences[1].slice(0, 160)}` : "";
    lines.push(
      `- **${chunk.sourceTitle} (Sayfa ${chunk.pageNumber}):** ${highlight}${secondary} [${chunk.refIndex}]`,
    );
    used.push(chunk.refIndex);
  });

  return {
    answerMarkdown: lines.join("\n"),
    usedCitationIndices: used,
  };
}

function tokenizeQuery(q: string): string[] {
  return q
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function buildLocalDeterministicQa(
  question: string,
  chunks: readonly PromptChunkContext[],
): { answerMarkdown: string; usedCitationIndices: number[] } {
  const qTokens = tokenizeQuery(question);
  const scored = chunks
    .map((chunk) => {
      const lower = sanitizeUntrustedChunkText(chunk.content).toLocaleLowerCase("tr-TR");
      const matches = qTokens.filter((tok) => lower.includes(tok)).length;
      return { chunk, matches };
    })
    .filter((item) => item.matches > 0)
    .sort((a, b) => b.matches - a.matches);

  if (scored.length === 0) {
    return {
      answerMarkdown:
        "Seçili kaynaklarda bu soruya ilişkin doğrulanabilir bir bilgi bulunamadı. Sol panelden ilgili PDF kaynağının seçili olduğundan emin olun.",
      usedCitationIndices: [],
    };
  }

  const top = scored.slice(0, 3);
  const bullets = top.map(({ chunk }) => {
    const safe = sanitizeUntrustedChunkText(chunk.content);
    const snippet = safe.slice(0, 280).trim();
    return `- ${snippet} [${chunk.refIndex}]`;
  });

  return {
    answerMarkdown: [`**Kaynak Temelli Yanıt:**`, "", ...bullets].join("\n"),
    usedCitationIndices: top.map((t) => t.chunk.refIndex),
  };
}

async function callGeminiStructured(
  systemInstruction: string,
  userPrompt: string,
): Promise<{ text: string; model: string }> {
  const env = getEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const model = env.AI_MODEL_FAST;

  const response = await client.models.generateContent({
    model,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  return {
    text: response.text ?? "",
    model,
  };
}

function mapUsedCitations(
  chunks: readonly PromptChunkContext[],
  usedIndices: readonly number[],
): CitationItem[] {
  const unique = Array.from(new Set(usedIndices));
  return unique
    .map((idx) => chunks.find((c) => c.refIndex === idx))
    .filter((c): c is PromptChunkContext => Boolean(c))
    .map((c) => ({
      index: c.refIndex,
      chunkId: c.chunkId,
      sourceId: c.sourceId,
      sourceTitle: c.sourceTitle,
      pageNumber: c.pageNumber,
      excerpt: sanitizeUntrustedChunkText(c.content).slice(0, 360),
    }));
}

export async function generateGroundedNotebookResponse(params: {
  userId: string;
  mode: "SUMMARY" | "QA";
  question?: string;
  chunks: readonly PromptChunkContext[];
}): Promise<GroundedRagResponse> {
  const env = getEnv();
  const activeModel = env.AI_PROVIDER === "gemini" ? env.AI_MODEL_FAST : "lorn-local-rag-v1";
  const xmlContext = wrapChunksInSourceContextXml(params.chunks);
  const normalizedKeyPayload = JSON.stringify({
    mode: params.mode,
    q: (params.question ?? "").trim().toLocaleLowerCase("tr-TR"),
    ctx: xmlContext,
  });
  const cacheKey = buildAiCacheKey(NOTEBOOK_PROMPT_VERSION, activeModel, normalizedKeyPayload);

  const cached = getCachedAiResponse<{
    answerMarkdown: string;
    usedCitationIndices: number[];
  }>(cacheKey);

  if (cached) {
    await assertAndRecordAiQuota(params.userId, `NOTEBOOK_${params.mode}`, activeModel, true);
    return {
      answerMarkdown: cached.answerMarkdown,
      citations: mapUsedCitations(params.chunks, cached.usedCitationIndices),
      cacheHit: true,
      model: activeModel,
    };
  }

  let validatedOutput: { answerMarkdown: string; usedCitationIndices: number[] };

  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY.trim().length > 0) {
    const sys =
      params.mode === "SUMMARY"
        ? buildGroundedSummarySystemPrompt()
        : buildGroundedRagQaSystemPrompt();
    const prompt =
      params.mode === "SUMMARY"
        ? `${xmlContext}\n\nYukarıdaki kaynaklardan kapsamlı ve atıflı bir ders özeti çıkar.`
        : `${xmlContext}\n\nKullanıcı Sorusu: ${params.question ?? ""}`;

    try {
      const raw = await callGeminiStructured(sys, prompt);
      validatedOutput = groundedAiOutputSchema.parse(JSON.parse(raw.text));
    } catch {
      validatedOutput =
        params.mode === "SUMMARY"
          ? buildLocalDeterministicSummary(params.chunks)
          : buildLocalDeterministicQa(params.question ?? "", params.chunks);
    }
  } else {
    validatedOutput =
      params.mode === "SUMMARY"
        ? buildLocalDeterministicSummary(params.chunks)
        : buildLocalDeterministicQa(params.question ?? "", params.chunks);
  }

  setCachedAiResponse(cacheKey, validatedOutput);
  await assertAndRecordAiQuota(
    params.userId,
    `NOTEBOOK_${params.mode}`,
    activeModel,
    false,
    Math.ceil(xmlContext.length / 4),
    Math.ceil(validatedOutput.answerMarkdown.length / 4),
  );

  return {
    answerMarkdown: validatedOutput.answerMarkdown,
    citations: mapUsedCitations(params.chunks, validatedOutput.usedCitationIndices),
    cacheHit: false,
    model: activeModel,
  };
}

export async function generateSocraticHint(params: {
  userId: string;
  question: string;
  contextSnippet: string;
}): Promise<string> {
  const env = getEnv();
  const activeModel = env.AI_PROVIDER === "gemini" ? env.AI_MODEL_FAST : "lorn-local-socratic-v1";
  const safeSnippet = sanitizeUntrustedChunkText(params.contextSnippet).slice(0, 2400);
  const xml = `<source_context>\n${safeSnippet}\n</source_context>`;

  await assertAndRecordAiQuota(params.userId, "ASK_LORN_SOCRATIC", activeModel, false, 180, 90);

  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY.trim().length > 0) {
    try {
      const raw = await callGeminiStructured(
        buildSocraticSystemPrompt(),
        `${xml}\n\nÖğrenci Sorusu: ${params.question}`,
      );
      const parsed = z.object({ answerMarkdown: z.string().min(1) }).parse(JSON.parse(raw.text));
      return parsed.answerMarkdown;
    } catch {
      // Yerel yedeklemeye düş
    }
  }

  const preview = safeSnippet
    ? `İlgili ders bağlamındaki anahtar ipucu: *"${safeSnippet.slice(0, 180)}..."*`
    : "Bu kavramı temel tanım ve kullanım amacı üzerinden ikiye ayırarak düşünelim.";

  return `${preview}\n\n**Yönlendirici Soru:** "${params.question}" sorusundaki temel değişkenin sonuç üzerindeki etkisini kendi cümlelerinle nasıl açıklarsın?`;
}
