import type { askNotebookQuestionAction } from "./actions";
export type Preview = { title: string; page: number; excerpt: string };
export async function streamQuestion(
  input: unknown,
  signal: AbortSignal,
  show: (p: Preview) => void,
): ReturnType<typeof askNotebookQuestionAction> {
  try {
    const res = await fetch("/api/notebooks/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal,
    });
    if (!res.ok) return { ok: false, error: (await res.json()).error };
    const reader = res.body?.pipeThrough(new TextDecoderStream()).getReader();
    if (!reader) throw Error();
    let pending = "";
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      pending += part.value;
      const packets = pending.split("\n");
      pending = packets.pop() ?? "";
      for (const packet of packets) {
        if (!packet) continue;
        const data = JSON.parse(packet);
        if (data.preview) show(data.preview);
        else return data;
      }
    }
  } catch {
    if (signal.aborted) return { ok: false, error: "Yanıt durduruldu." };
  }
  return { ok: false, error: "Bağlantı kesildi. Kayıtları kontrol etmek için defteri yenile." };
}
