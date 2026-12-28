import { setTimeout as delay } from "node:timers/promises";

// Prime only the local search model. Never send user content or download a model.
export async function warmSearch(signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(45000)]);
  for (let attempt = 0; attempt < 12 && !deadline.aborted; attempt++) {
    try {
      const response = await fetch("http://127.0.0.1:11439/api/embed", {
        method: "POST",
        redirect: "error",
        signal: deadline,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "embeddinggemma:latest",
          input: ["task: search result | query: ders"],
          keep_alive: "10m",
        }),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return false;
      }
      const vector = (await response.json()).embeddings?.[0];
      return Array.isArray(vector) && vector.length > 0 && vector.every(Number.isFinite);
    } catch (err) {
      // The desktop may have just spawned Ollama. Only retry connection refusal.
      if (err.cause?.code !== "ECONNREFUSED" || deadline.aborted) return false;
      await delay(350, undefined, { signal: deadline }).catch(() => {});
    }
  }
  return false;
}
