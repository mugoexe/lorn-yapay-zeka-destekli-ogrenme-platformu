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
  invokeStructuredJsonWithConfig,
  resolveUserAiConfig,
} from "@/server/ai/runtime-client";
import {
  buildGroundedRagQaSystemPrompt,
  buildGroundedSummarySystemPrompt,
  buildSocraticSystemPrompt,
  NOTEBOOK_PROMPT_VERSION,
  sanitizeUntrustedChunkText,
  wrapChunksInSourceContextXml,
  type PromptChunkContext,
} from "@/server/ai/prompts/notebook";

export const groundedAiOutputSchema = z.object({
  answerMarkdown: z.string().min(1).max(16_000),
  usedCitationIndices: z
    .array(z.coerce.number().int().min(1).max(30))
    .max(20)
    .optional()
    .default([]),
});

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
  usesSystemQuota: boolean = true,
): Promise<void> {
  const env = getEnv();
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  if (!cacheHit && usesSystemQuota) {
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
        `Günlük yapay zekâ kullanım kotanız (${limit}) doldu. Ayarlar'dan kendi API anahtarınızı (BYOK) veya yerel Ollama modelinizi bağlayarak sınırsız devam edebilirsiniz.`,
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

function hasAnyRootOverlapWithChunks(
  question: string,
  chunks: readonly PromptChunkContext[],
): boolean {
  const qTokens = tokenizeQuery(question);
  if (qTokens.length === 0) return true;
  const roots = qTokens.map((t) => (t.length >= 6 ? t.slice(0, 5) : t));
  return chunks.some((chunk) => {
    const lower = sanitizeUntrustedChunkText(chunk.content).toLocaleLowerCase("tr-TR");
    return roots.some((r) => lower.includes(r));
  });
}

function normalizeModelCitations(
  rawAnswer: string,
  rawIndices: readonly number[],
  chunks: readonly PromptChunkContext[],
  mode: "SUMMARY" | "QA",
): { answerMarkdown: string; usedCitationIndices: number[] } {
  const maxRef = chunks.length;
  const extractedFromText: number[] = [];
  const regex = /\[(\d+)\]/g;
  let match = regex.exec(rawAnswer);
  while (match) {
    const num = Number(match[1]);
    if (num >= 1 && num <= maxRef) {
      extractedFromText.push(num);
    }
    match = regex.exec(rawAnswer);
  }

  const validDeclared = rawIndices.filter((n) => n >= 1 && n <= maxRef);
  const merged = Array.from(new Set([...extractedFromText, ...validDeclared]));

  let finalMarkdown = rawAnswer.trim();
  if (merged.length === 0 && mode === "SUMMARY" && maxRef >= 1) {
    finalMarkdown = `${finalMarkdown} [1]`;
    merged.push(1);
  } else if (extractedFromText.length === 0 && merged.length > 0) {
    const tags = merged.map((n) => `[${n}]`).join(" ");
    finalMarkdown = `${finalMarkdown} ${tags}`;
  }

  return {
    answerMarkdown: finalMarkdown,
    usedCitationIndices: merged,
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
  const aiCfg = await resolveUserAiConfig(params.userId);
  const activeModel = aiCfg.modelLabel;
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
    await assertAndRecordAiQuota(
      params.userId,
      `NOTEBOOK_${params.mode}`,
      activeModel,
      true,
      0,
      0,
      aiCfg.usesSystemQuota,
    );
    return {
      answerMarkdown: cached.answerMarkdown,
      citations: mapUsedCitations(params.chunks, cached.usedCitationIndices),
      cacheHit: true,
      model: activeModel,
    };
  }

  let validatedOutput: { answerMarkdown: string; usedCitationIndices: number[] };

  const sys =
    params.mode === "SUMMARY"
      ? buildGroundedSummarySystemPrompt()
      : buildGroundedRagQaSystemPrompt();
  const prompt =
    params.mode === "SUMMARY"
      ? `${xmlContext}\n\nYukarıdaki kaynaklardan kapsamlı ve atıflı bir ders özeti çıkar.`
      : `${xmlContext}\n\nKullanıcı Sorusu: ${params.question ?? ""}`;

  // Kaynak dışı soru koruması: Seçili kaynaklarla hiçbir kök/kavram örtüşmesi yoksa sıfır halüsinasyon yanıtı dön
  if (params.mode === "QA" && !hasAnyRootOverlapWithChunks(params.question ?? "", params.chunks)) {
    validatedOutput = {
      answerMarkdown:
        "Seçili kaynaklarda bu soruya ilişkin doğrulanabilir bir bilgi bulunamadı. Sol panelden ilgili ders kaynağının seçili olduğundan emin olun.",
      usedCitationIndices: [],
    };
  } else {
    try {
      const rawJsonText = await invokeStructuredJsonWithConfig(aiCfg, sys, prompt);
      if (rawJsonText) {
        const parsed = groundedAiOutputSchema.parse(JSON.parse(rawJsonText));
        validatedOutput = normalizeModelCitations(
          parsed.answerMarkdown,
          parsed.usedCitationIndices,
          params.chunks,
          params.mode,
        );
      } else {
        validatedOutput =
          params.mode === "SUMMARY"
            ? buildLocalDeterministicSummary(params.chunks)
            : buildLocalDeterministicQa(params.question ?? "", params.chunks);
      }
    } catch {
      validatedOutput =
        params.mode === "SUMMARY"
          ? buildLocalDeterministicSummary(params.chunks)
          : buildLocalDeterministicQa(params.question ?? "", params.chunks);
    }
  }

  setCachedAiResponse(cacheKey, validatedOutput);
  await assertAndRecordAiQuota(
    params.userId,
    `NOTEBOOK_${params.mode}`,
    activeModel,
    false,
    Math.ceil(xmlContext.length / 4),
    Math.ceil(validatedOutput.answerMarkdown.length / 4),
    aiCfg.usesSystemQuota,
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
  const aiCfg = await resolveUserAiConfig(params.userId);
  const activeModel = aiCfg.modelLabel;
  const safeSnippet = sanitizeUntrustedChunkText(params.contextSnippet).slice(0, 2400);
  const xml = `<source_context>\n${safeSnippet}\n</source_context>`;

  await assertAndRecordAiQuota(
    params.userId,
    "ASK_LORN_SOCRATIC",
    activeModel,
    false,
    180,
    90,
    aiCfg.usesSystemQuota,
  );

  try {
    const rawJsonText = await invokeStructuredJsonWithConfig(
      aiCfg,
      buildSocraticSystemPrompt(),
      `${xml}\n\nÖğrenci Sorusu: ${params.question}`,
    );
    if (rawJsonText) {
      const parsed = z.object({ answerMarkdown: z.string().min(1) }).parse(JSON.parse(rawJsonText));
      return parsed.answerMarkdown;
    }
  } catch {
    // Yerel yedeklemeye düş
  }

  const preview = safeSnippet
    ? `İlgili ders bağlamındaki anahtar ipucu: *"${safeSnippet.slice(0, 180)}..."*`
    : "Bu kavramı temel tanım ve kullanım amacı üzerinden ikiye ayırarak düşünelim.";

  return `${preview}\n\n**Yönlendirici Soru:** "${params.question}" sorusundaki temel değişkenin sonuç üzerindeki etkisini kendi cümlelerinle nasıl açıklarsın?`;
}
