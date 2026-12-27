// @vitest-environment node
import { it, expect, vi } from "vitest";
import { db } from "@/server/db";
import { generateGroundedNotebookResponse } from "@/server/ai/provider";
import * as runtime from "@/server/ai/runtime-client";
it("Model kesintisi ve geçersiz atıf açıkça belirtilir, sonraki deneme önbellekten gelmez", async () => {
  const user = await db.user.create({
    data: { name: "Test", email: crypto.randomUUID() + "@lorn.test", passwordHash: "test" },
  });
  vi.stubEnv("LORN_NOTEBOOK_AI", "1");
  const model = vi
    .spyOn(runtime, "invokeStructuredJsonWithConfig")
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValueOnce('{"steps":[1,2,999]}')
    .mockResolvedValueOnce('{"steps":[1,2,4]}');
  try {
    const chunks = ["Çekirdek", "Hücre", "Zar", "Doku"].map((title, i) => ({
      sourceId: "s",
      sourceTitle: "Ders",
      pageNumber: i + 1,
      refIndex: i + 1,
      chunkId: "test" + i,
      content: title + "\nNedir?\n" + title + " için örnek kavram tanımı.",
    }));
    const run = () =>
      generateGroundedNotebookResponse({ userId: user.id, mode: "SUMMARY", chunks });
    for (let i = 0; i < 2; i++) {
      const result = await run();
      expect(result.model).toBe("lorn-fallback");
      expect(result.answerMarkdown).toContain("Modelden doğrulanabilir yanıt alınamadı");
      expect(result.citations.every((c) => c.index <= 4)).toBe(true);
    }
    expect((await run()).answerMarkdown).toContain("Çalışma sırası");
    expect((await run()).cacheHit).toBe(true);
    expect(model).toHaveBeenCalledTimes(3);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await db.user.delete({ where: { id: user.id } });
  }
});
