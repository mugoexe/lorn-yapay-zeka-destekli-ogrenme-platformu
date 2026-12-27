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

export interface LocalOllamaModelInfo {
  name: string;
  sizeGb: string;
  parameterSize: string;
}

export async function listLocalOllamaModels(
  rawBaseUrl: string = "http://127.0.0.1:11434",
): Promise<{
  reachable: boolean;
  baseUrl: string;
  models: LocalOllamaModelInfo[];
}> {
  const baseUrl = validateAiBaseUrl(rawBaseUrl || "http://127.0.0.1:11434", "OLLAMA");
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(2_500),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { reachable: false, baseUrl, models: [] };
    }
    const payload = (await res.json()) as {
      models?: Array<{
        name?: string;
        size?: number;
        details?: { parameter_size?: string };
      }>;
    };
    const models: LocalOllamaModelInfo[] = (payload.models ?? [])
      .filter((m): m is { name: string; size?: number; details?: { parameter_size?: string } } =>
        Boolean(m.name),
      )
      .map((m) => ({
        name: m.name,
        sizeGb: m.size ? `${(m.size / 1_073_741_824).toFixed(1)} GB` : "Yerel",
        parameterSize: m.details?.parameter_size ?? "",
      }));

    return { reachable: true, baseUrl, models };
  } catch {
    return { reachable: false, baseUrl, models: [] };
  }
}

export async function resolveUserAiConfig(userId: string): Promise<ResolvedAiConfig> {
  const env = getEnv();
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
  const customModel = user?.aiModelPref?.trim() || "";
  const decryptedKey = decryptUserSecret(user?.aiApiKeyEnc);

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
    const baseUrl = validateAiBaseUrl(
      user?.aiBaseUrl || env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
      "OLLAMA",
    );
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
    const baseUrl = validateAiBaseUrl(
      user?.aiBaseUrl || "https://api.openai.com/v1",
      "OPENAI_COMPAT",
    );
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
    const baseUrl = validateAiBaseUrl(env.OLLAMA_BASE_URL || "http://127.0.0.1:11434", "OLLAMA");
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
      headers: { "Content-Type": "application/json" },
      signal: signal ?? AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model,
        format: "json",
        stream: false,
        keep_alive: "30m",
        options: {
          temperature: cfg.baseUrl === "http://127.0.0.1:11439" ? 0 : 0.2,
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
  );

  if (!probe) {
    return {
      ok: false,
      modelLabel: cfg.modelLabel,
      message: "AI sağlayıcısından yanıt alınamadı.",
    };
  }

  JSON.parse(probe);
  const elapsedMs = Date.now() - startedAt;
  return {
    ok: true,
    modelLabel: cfg.modelLabel,
    message: `${cfg.modelLabel} bağlantısı başarıyla doğrulandı (${elapsedMs} ms)!`,
  };
}
