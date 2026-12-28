import { validateAiBaseUrl } from "@/server/security/secret-vault";
import { getEnv } from "@/server/env";

export const desktopOllama = "http://127.0.0.1:11439";
const standardOllama = "http://127.0.0.1:11434";

export interface LocalOllamaModelInfo {
  name: string;
  sizeGb: string;
  parameterSize: string;
}
export function defaultOllamaUrl() {
  const configured = getEnv().OLLAMA_BASE_URL;
  return process.env.LORN_DESKTOP_MODE === "1" && configured === standardOllama
    ? desktopOllama
    : configured;
}

export function managedOllamaUrl(url: string) {
  return /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):(?:11434|11439)$/.test(url);
}

// An explicit scan never substitutes a different server.
export async function listLocalOllamaModels(rawBaseUrl?: string) {
  const baseUrl = validateAiBaseUrl(rawBaseUrl?.trim() || defaultOllamaUrl(), "OLLAMA");
  const offline = { reachable: false, baseUrl, models: [] as LocalOllamaModelInfo[] };
  try {
    const res = await fetch(baseUrl + "/api/tags", {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2500),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return offline;
    const payload = await res.json();
    if (!Array.isArray(payload?.models)) return offline;
    const models: LocalOllamaModelInfo[] = [];
    for (const item of payload.models) {
      if (typeof item?.name !== "string" || !item.name.trim()) continue;
      models.push({
        name: item.name,
        sizeGb:
          typeof item.size === "number" && item.size > 0
            ? (item.size / 1073741824).toFixed(1) + " GB"
            : "Yerel",
        parameterSize:
          typeof item.details?.parameter_size === "string" ? item.details.parameter_size : "",
      });
    }
    return { reachable: true, baseUrl, models };
  } catch {
    return offline;
  }
}

// Only the two known loopback ports may be interchanged. A custom URL stays pinned.
export async function discoverOllama(preferred?: string, model = "") {
  const first = validateAiBaseUrl(preferred?.trim() || defaultOllamaUrl(), "OLLAMA");
  const result = await listLocalOllamaModels(first);
  if (!managedOllamaUrl(first)) return result;
  const match = (row: typeof result) =>
    row.models.some((m) =>
      model ? m.name === model || m.name === model + ":latest" : !/embed/i.test(m.name),
    );
  if (match(result)) return result;
  const other = await listLocalOllamaModels(
    first.endsWith(":11439") ? standardOllama : desktopOllama,
  );
  if (
    match(other) ||
    (!result.reachable && other.reachable) ||
    (!result.models.length && other.models.length)
  )
    return other;
  return result;
}
