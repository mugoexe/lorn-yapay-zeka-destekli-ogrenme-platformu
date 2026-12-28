import {
  defaultOllamaUrl,
  desktopOllama,
  discoverOllama,
  managedOllamaUrl,
} from "./ollama-discovery";
import { GoogleGenAI } from "@google/genai";
import { db } from "@/server/db";
import { getEnv } from "@/server/env";
import { decryptUserSecret, validateAiBaseUrl } from "@/server/security/secret-vault";

export type UserAiProviderPref = "SYSTEM" | "GEMINI_BYOK" | "OPENAI_COMPAT" | "OLLAMA";

export interface ResolvedAiConfig {
  provider: UserAiProviderPref;
  usesSystemQuota: boolean;
  modelLabel: string;
  apiKey: string | null;
  baseUrl: string | null;
}

export { listLocalOllamaModels, type LocalOllamaModelInfo } from "./ollama-discovery";

export async function resolveUserAiConfig(userId: string): Promise<ResolvedAiConfig> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      aiProviderPref: true,
      aiModelPref: true,
      aiBaseUrl: true,
      aiApiKeyEnc: true,
    },
  });

  const pref = (user?.aiProviderPref as UserAiProviderPref | undefined) ?? "SYSTEM";
  const cfg = resolveAiConfig(
    pref,
    user?.aiModelPref ?? "",
    user?.aiBaseUrl ?? "",
    pref === "GEMINI_BYOK" || pref === "OPENAI_COMPAT"
      ? decryptUserSecret(user?.aiApiKeyEnc)
      : null,
  );
  // Older desktop accounts may still point to the standard port. Resolve at use
  // time without writing to the account or rerouting explicitly configured hosts.
  if (
    process.env.LORN_DESKTOP_MODE === "1" &&
    cfg.baseUrl &&
    cfg.modelLabel.startsWith("ollama:") &&
    managedOllamaUrl(cfg.baseUrl)
  ) {
    cfg.baseUrl = (await discoverOllama(cfg.baseUrl, cfg.modelLabel.slice(7))).baseUrl;
  }
  return cfg;
}

export function resolveAiConfig(
  pref: UserAiProviderPref,
  modelName: string,
  url: string,
  decryptedKey: string | null,
): ResolvedAiConfig {
  const env = getEnv();
  const customModel = modelName.trim();
  if (pref === "GEMINI_BYOK" && decryptedKey) {
    const model = customModel || "gemini-2.5-flash";
    return {
      provider: "GEMINI_BYOK",
      usesSystemQuota: false,
      modelLabel: `byok-gemini:${model}`,
      apiKey: decryptedKey,
      baseUrl: null,
    };
  }

  if (pref === "OLLAMA") {
    const baseUrl = validateAiBaseUrl(url || defaultOllamaUrl(), "OLLAMA");
    const model = customModel || env.OLLAMA_MODEL || "qwen2.5:3b";
    return {
      provider: "OLLAMA",
      usesSystemQuota: false,
      modelLabel: `ollama:${model}`,
      apiKey: null,
      baseUrl,
    };
  }

  if (pref === "OPENAI_COMPAT") {
    const baseUrl = validateAiBaseUrl(url || "https://api.openai.com/v1", "OPENAI_COMPAT");
    const model = customModel || "gpt-4o-mini";
    return {
      provider: "OPENAI_COMPAT",
      usesSystemQuota: false,
      modelLabel: `openai-compat:${model}`,
      apiKey: decryptedKey,
      baseUrl,
    };
  }

  // SYSTEM varsayılan sağlayıcı: Gemini veya Yerel Ollama veya Deterministik Yedek
  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY.trim().length > 0) {
    return {
      provider: "SYSTEM",
      usesSystemQuota: true,
      modelLabel: env.AI_MODEL_FAST,
      apiKey: env.GEMINI_API_KEY,
      baseUrl: null,
    };
  }

  if (env.AI_PROVIDER === "ollama") {
    const baseUrl = validateAiBaseUrl(defaultOllamaUrl(), "OLLAMA");
    const model = env.OLLAMA_MODEL || "qwen2.5:3b";
    return {
      provider: "SYSTEM",
      usesSystemQuota: true,
      modelLabel: `ollama:${model}`,
      apiKey: null,
      baseUrl,
    };
  }

  return {
    provider: "SYSTEM",
    usesSystemQuota: true,
    modelLabel: "lorn-local-rag-v2",
    apiKey: null,
    baseUrl: null,
  };
}

function extractCleanJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function invokeStructuredJsonWithConfig(
  cfg: ResolvedAiConfig,
  systemInstruction: string,
  userPrompt: string,
  signal?: AbortSignal,
  maxTokens?: number,
): Promise<string | null> {
  const isOllamaModel = cfg.provider === "OLLAMA" || cfg.modelLabel.startsWith("ollama:");

  if (cfg.provider === "SYSTEM" && !cfg.apiKey && !isOllamaModel) {
    return null; // Deterministik yerel motor devreye girer
  }

  if ((cfg.provider === "SYSTEM" || cfg.provider === "GEMINI_BYOK") && cfg.apiKey) {
    const model = cfg.modelLabel.replace(/^byok-gemini:/, "");
    const client = new GoogleGenAI({ apiKey: cfg.apiKey });
    const response = await client.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        abortSignal: signal,
        systemInstruction,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });
    return extractCleanJsonText(response.text ?? "");
  }

  if (isOllamaModel && cfg.baseUrl) {
    const model = cfg.modelLabel.replace(/^ollama:/, "");
    const res = await fetch(`${cfg.baseUrl}/api/chat`, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      signal: signal ?? AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model,
        format: "json",
        stream: false,
        keep_alive: "30m",
        options: {
          temperature: cfg.baseUrl === desktopOllama ? 0 : 0.2,
          num_ctx: 4096,
          ...(maxTokens ? { num_predict: maxTokens } : {}),
        },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`Ollama yanıt hatası (${res.status})`);
    }
    const json = (await res.json()) as { message?: { content?: string } };
    return extractCleanJsonText(json.message?.content ?? "");
  }

  if (cfg.provider === "OPENAI_COMPAT" && cfg.baseUrl) {
    const model = cfg.modelLabel.replace(/^openai-compat:/, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (cfg.apiKey) {
      headers.Authorization = `Bearer ${cfg.apiKey}`;
    }
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      redirect: "error",
      headers,
      signal: signal ?? AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI uyumlu servis hatası (${res.status})`);
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return extractCleanJsonText(json.choices?.[0]?.message?.content ?? "");
  }

  return null;
}

export async function testAiConfigConnectivity(
  cfg: ResolvedAiConfig,
): Promise<{ ok: boolean; modelLabel: string; message: string }> {
  const isOllamaModel = cfg.provider === "OLLAMA" || cfg.modelLabel.startsWith("ollama:");

  if (cfg.provider === "SYSTEM" && !cfg.apiKey && !isOllamaModel) {
    return {
      ok: true,
      modelLabel: cfg.modelLabel,
      message: "Yerel deterministik LORN sentez motoru aktif ve çevrimdışı kullanıma hazır.",
    };
  }

  const startedAt = Date.now();
  const probe = await invokeStructuredJsonWithConfig(
    cfg,
    'Yalnızca geçerli JSON döndür: {"status":"ok"}',
    "Bağlantı testi.",
    AbortSignal.timeout(60000),
    64,
  );

  if (!probe) {
    return {
      ok: false,
      modelLabel: cfg.modelLabel,
      message: "AI sağlayıcısından yanıt alınamadı.",
    };
  }

  if (JSON.parse(probe)?.status !== "ok") throw new Error("Beklenen test yanıtı alınamadı.");
  const elapsedMs = Date.now() - startedAt;
  return {
    ok: true,
    modelLabel: cfg.modelLabel,
    message: `${cfg.modelLabel} bağlantısı başarıyla doğrulandı (${elapsedMs} ms)!`,
  };
}
