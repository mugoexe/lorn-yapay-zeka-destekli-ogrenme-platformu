// @vitest-environment node
import { it, expect, vi } from "vitest";
import { generateGroundedNotebookResponse as answer } from "@/server/ai/provider";
import { needsSemanticSearch, modelEvidence } from "@/server/ai/hybrid";
import { conceptEvidence } from "@/server/ai/concept-evidence";
import { focus, missing } from "@/server/ai/evidence";
import * as runtime from "@/server/ai/runtime-client";
import { db } from "@/server/db";

const page = (content: string, i = 1) => ({
  sourceId: String(i),
  sourceTitle: "Ders " + i,
  pageNumber: i,
  refIndex: i,
  chunkId: "c" + i,
  content,
});
const auth = page(
  "Authorization\nTeknik kavram • Yetkilendirme\nNedir?\nHangi kaynaklara erişilebileceğini belirler.\nNeden önemli?\nYetkisiz işlemleri önler.",
);
it("Arama yalnızca eksik veya yoruma açık büyük seçimde genişler", () => {
  expect(needsSemanticSearch("no-evidence", 19, 20)).toBe(false);
  expect(needsSemanticSearch("interpret", 20, 20)).toBe(true);
  expect(needsSemanticSearch("local-tool", 100, 20)).toBe(false);
  expect(needsSemanticSearch("cache", 20, 20)).toBe(false);
});
it("Türkçe alt başlığı özgün kavramla eşler", () => {
  const a = conceptEvidence([auth], "Yetkilendirme neden önemli?");
  expect(a?.answerMarkdown).toMatch(/Authorization.*Yetkisiz işlemleri önler/);
  expect(conceptEvidence([auth], "Şifreleme neden önemli?")).toBeUndefined();
});
it("Sentezde en yüksek puanlı tek belge tüm alanı kaplamaz", () => {
  const list = [1, 2, 3, 4, 5].map((i) => ({
    ...page("Rüzgâr hızı ve rüzgâr yönü her sabah ölçülür.", i),
    sourceId: i < 5 ? "a" : "b",
  }));
  const selected = modelEvidence(focus(list, "Rüzgâr hızı nedir?"), missing, "synthesize", true);
  expect(new Set(selected.map((c) => c.sourceId)).size).toBe(2);
  expect(selected).toHaveLength(4);
});
async function check(run: (userId: string, invoke: ReturnType<typeof vi.fn>) => Promise<void>) {
  const user = await db.user.create({
    data: { email: crypto.randomUUID() + "@example.test", name: "Deneme", passwordHash: "x" },
  });
  vi.stubEnv("LORN_NOTEBOOK_AI", "1");
  const invoke = vi
    .fn()
    .mockResolvedValue(
      '{"answerMarkdown":"Yanlış değer 98765. [999]","usedCitationIndices":[999]}',
    );
  vi.spyOn(runtime, "invokeStructuredJsonWithConfig").mockImplementation(invoke);
  try {
    await run(user.id, invoke);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await db.user.delete({ where: { id: user.id } });
  }
}
it("Kesin yanıtta model kotası kullanılmaz, sürüm değişince önbellek yenilenir", () =>
  check(async (userId, invoke) => {
    const retrieve = vi.fn();
    const ask = (version: string) =>
      answer({
        userId,
        mode: "QA",
        question: "Yetkilendirme neden önemli?",
        chunks: [{ ...auth, version }],
        refine: { limit: 1, retrieve },
      });
    expect((await ask("a")).trace?.strategy).toBe("local-tool");
    expect((await ask("a")).cacheHit).toBe(true);
    expect((await ask("b")).cacheHit).toBe(false);
    expect(retrieve).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
    expect(await db.aiUsageLog.count({ where: { userId, cacheHit: false } })).toBe(0);
  }));
it("Tek arama denemesi sonunda hâlâ eksik olan sayı tahmin edilmez", () =>
  check(async (userId, invoke) => {
    const chunks = [auth],
      retrieve = vi.fn().mockResolvedValue(chunks);
    const r = await answer({
      userId,
      mode: "QA",
      question: "Eğitmenin doğum yılı kaçtır?",
      chunks,
      refine: { limit: 1, retrieve },
    });
    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(r.trace?.semanticRetry).toBe(true);
    expect(r.citations).toHaveLength(0);
    expect(invoke).not.toHaveBeenCalled();
  }));
it("Sahte atıf içeren model taslağı kaynak yanıtını değiştirmez", () =>
  check(async (userId, invoke) => {
    const r = await answer({
      userId,
      mode: "QA",
      question: "Kütüphane ne zaman açıldı?",
      chunks: [page("Kütüphane 2022 yılında açıldı.")],
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(r.answerMarkdown).toContain("2022");
    expect(r.answerMarkdown).not.toContain("98765");
    expect(r.trace?.modelCalls).toBe(1);
  }));
it("Karşılaştırmada yalnızca geçerli kaynak cümleleri seçilebilir", async () => {
  const { comparisonRows, renderComparison } = await import("@/server/ai/hybrid");
  const rows = comparisonRows({
    answerMarkdown:
      "- **A** · Birinci tanım. İkinci açıklama. [8]\n- **B** · Öteki kavramın tanımı. [4]",
    usedCitationIndices: [8, 4],
  })!;
  expect(renderComparison(rows, [1, 2])).toBeUndefined();
  expect(renderComparison(rows, [2, 1])?.answerMarkdown).toContain("İkinci açıklama. [8]");
  expect(renderComparison(rows, [2, 1])?.usedCitationIndices).toEqual([8, 4]);
});
it("Ders adları kavramla örtüştüğünde belgeye özgü yanıt korunur", () => {
  const sources = [
    { ...auth, sourceTitle: "Erişim.pdf" },
    { ...page("Prompt\nNedir?\nModele verilen talimattır.", 2), sourceTitle: "Prompt.pdf" },
  ];
  expect(
    conceptEvidence(sources, "Erişim ve Prompt derslerinde Yetkilendirme neden önemli?"),
  ).toBeUndefined();
});
