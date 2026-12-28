import { createHash } from "node:crypto";
import { cosineSimilarity } from "./chunker";

export const notebookHost = "http://127.0.0.1:11439";
const embeddingModel = "embeddinggemma:latest";
const vectors = new Map<string, number[]>();
// Ollama can evict a model before keep_alive expires when VRAM is tight.
// Recheck residency on cache misses, including after idle periods or a model switch.
async function searchSignal(parent?: AbortSignal) {
  const bounded = (ms: number) => {
    const timer = AbortSignal.timeout(ms);
    return parent ? AbortSignal.any([parent, timer]) : timer;
  };
  const cold = bounded(45000);
  try {
    const response = await fetch(notebookHost + "/api/ps", {
      redirect: "error",
      signal: bounded(900),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return cold;
    }
    const { models } = (await response.json()) as {
      models: { name: string; size: number; size_vram: number }[];
    };
    const model = models.find((m) => m.name === embeddingModel);
    // CPU offload can be much slower even when the weights are resident.
    if (model && model.size > 0 && model.size_vram >= model.size) return bounded(9000);
  } catch {
    // Older servers may support /api/embed without model residency information.
  }
  return cold;
}

export async function semanticScores(query: string, texts: string[], parent?: AbortSignal) {
  if (process.env.LORN_NOTEBOOK_AI !== "1" || parent?.aborted || !texts.length) return [];
  const inputs = [
    "task: search result | query: " + query,
    ...texts.map((t) => "title: Ders | text: " + t),
  ];
  const keys = inputs.map((x) => createHash("sha256").update(x).digest("hex"));
  const missing = inputs.flatMap((_, i) => (vectors.has(keys[i]!) ? [] : [i]));
  try {
    const signal = missing.length ? await searchSignal(parent) : parent;
    for (let start = 0; start < missing.length; start += 8) {
      signal?.throwIfAborted();
      const batch = missing.slice(start, start + 8);
      const response = await fetch(notebookHost + "/api/embed", {
        method: "POST",
        redirect: "error",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: embeddingModel,
          input: batch.map((i) => inputs[i]),
          keep_alive: "10m",
        }),
      });
      if (!response.ok) return [];
      const { embeddings } = (await response.json()) as { embeddings: number[][] };
      batch.forEach((index, i) => {
        const vec = embeddings[i];
        if (!vec?.length || !vec.every(Number.isFinite)) throw Error("invalid vector");
        if (vectors.size >= 1536) vectors.delete(vectors.keys().next().value!);
        vectors.set(keys[index]!, vec);
      });
    }
    const q = vectors.get(keys[0]!)!;
    return keys.slice(1).map((k) => cosineSimilarity(q, vectors.get(k)!));
  } catch {
    return [];
  }
}
