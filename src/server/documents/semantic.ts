import { createHash } from "node:crypto";
import { cosineSimilarity } from "./chunker";

export const notebookHost = "http://127.0.0.1:11439";
const vectors = new Map<string, number[]>();
export async function semanticScores(query: string, texts: string[], parent?: AbortSignal) {
  if (process.env.LORN_NOTEBOOK_AI !== "1") return [];
  const inputs = [
    "task: search result | query: " + query,
    ...texts.map((t) => "title: Ders | text: " + t),
  ];
  const keys = inputs.map((x) => createHash("sha256").update(x).digest("hex"));
  const missing = inputs.flatMap((_, i) => (vectors.has(keys[i]!) ? [] : [i]));
  try {
    const signal = parent
      ? AbortSignal.any([parent, AbortSignal.timeout(9000)])
      : AbortSignal.timeout(9000);
    for (let start = 0; start < missing.length; start += 8) {
      const batch = missing.slice(start, start + 8);
      const response = await fetch(notebookHost + "/api/embed", {
        method: "POST",
        redirect: "error",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "embeddinggemma:latest",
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
