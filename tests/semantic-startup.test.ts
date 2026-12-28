// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { semanticScores, notebookHost } from "@/server/documents/semantic";

const fetchMock = vi.fn<typeof fetch>();
const query = () => crypto.randomUUID();
beforeEach(() => {
  vi.stubEnv("LORN_NOTEBOOK_AI", "1");
  vi.stubGlobal("fetch", fetchMock.mockReset());
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const model = { name: "embeddinggemma:latest", size: 100 };
it.each([
  ["soğuk", [], 45000],
  ["kısmen CPU", [{ ...model, size_vram: 50 }], 45000],
  ["GPU belleğinde", [{ ...model, size_vram: 100 }], 9000],
  ["başka model", [{ ...model, name: "qwen2.5:7b", size_vram: 100 }], 45000],
] as const)("%s durumunda doğru süre sınırı ve önbellek", async (_, models, ms) => {
  const deadlines = vi.spyOn(AbortSignal, "timeout");
  const q = query(),
    t = query();
  fetchMock.mockResolvedValueOnce(Response.json({ models })).mockResolvedValueOnce(
    Response.json({
      embeddings: [
        [1, 0],
        [1, 0],
      ],
    }),
  );
  expect(await semanticScores(q, [t])).toEqual([1]);
  expect(fetchMock.mock.calls[0]?.[0]).toBe(notebookHost + "/api/ps");
  const index = deadlines.mock.calls.findIndex(([budget]) => budget === ms);
  expect(index).toBeGreaterThanOrEqual(0);
  expect(fetchMock.mock.calls[1]?.[1]?.signal).toBe(deadlines.mock.results[index]?.value);
  expect(await semanticScores(q, [t])).toEqual([1]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
it("model durumu okunamıyorsa vektör isteği yine yapılır", async () => {
  fetchMock.mockResolvedValueOnce(new Response("", { status: 404 })).mockResolvedValueOnce(
    Response.json({
      embeddings: [
        [1, 0],
        [0, 1],
      ],
    }),
  );
  expect(await semanticScores(query(), [query()])).toEqual([0]);
});
it("kullanıcı iptali durum kontrolü sırasında da geçerlidir", async () => {
  const ac = new AbortController();
  fetchMock.mockImplementationOnce(async () => {
    ac.abort();
    return Response.json({ models: [] });
  });
  expect(await semanticScores(query(), [query()], ac.signal)).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it("kapalı veya iptal edilmiş arama Ollama'ya gitmez", async () => {
  await semanticScores(query(), [query()], AbortSignal.abort());
  vi.stubEnv("LORN_NOTEBOOK_AI", "0");
  await semanticScores(query(), [query()]);
  expect(fetchMock).not.toHaveBeenCalled();
});
it("servis hatasında sözcük tabanlı arama korunur", async () => {
  fetchMock.mockRejectedValue(new Error("offline"));
  expect(await semanticScores(query(), [query()])).toEqual([]);
});
