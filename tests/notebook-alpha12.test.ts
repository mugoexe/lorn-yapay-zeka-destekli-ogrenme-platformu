// @vitest-environment node
import { it, expect, vi } from "vitest";
import { answerFromText, focus, missing, completeResponse } from "@/server/ai/evidence";
import { studySummary } from "@/server/ai/summary-style";
import { assessment } from "@/server/ai/assessment";
import { artifactKey, matchesArtifact } from "@/features/notebook-studio/artifact-key";
import { generateGroundedNotebookResponse } from "@/server/ai/provider";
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
const ask = (content: string, q: string) => answerFromText(focus([page(content)], q), q);
it("Satır sonundaki sayı ve işlem aynı örneğe bağlanır", () => {
  const text =
    "Örnek 3'te en düşük puan\n2, en yüksek puan 8 olup\nranj 8-2=6'dır. Örnek 4'te en düşük puan 7, en yüksek puan 10, ranj 3.";
  const q = "Örnek 3'te en düşük ve en yüksek puan kaçtır, ranj kaçtır?";
  const result = ask(text, q);
  expect(result.answerMarkdown).toMatch(/puan 2, en yüksek puan 8.*8-2=6/);
  expect(result.answerMarkdown).not.toContain("Örnek 4");
  expect(
    completeResponse({ ...result, answerMarkdown: "Örnek 3'te en düşük puan 2. [1]" }, result, q),
  ).toBe(false);
  expect(ask(text, q.replace("3", "5"))).toEqual(missing);
});
it("Başlık yerine iki kavramın açıklamasını bulur", () => {
  const result = ask(
    "Ağırlık ve Kütle\nAğırlık: Bir cisme uygulanan çekim kuvvetidir.\nKütle: Maddenin eylemsizlik ölçüsüdür.",
    "Ağırlık ile kütle arasındaki fark nedir?",
  );
  expect(result.answerMarkdown).toMatch(/çekim.*eylemsizlik/);
});
it.each([
  "Dersin eğitmeninin doğum yılı kaçtır?",
  "Dersin eğitmeninin e-posta adresi nedir?",
  "Dersin telefon numarası nedir?",
  "Dersin eğitmeni kimdir?",
])("İlgisiz tarih veya unvan kanıt sayılmaz · %s", (q) => {
  expect(ask("Dersin eğitmeni 2022 yılında sınıfa girdi. Ders programı güncellendi.", q)).toEqual(
    missing,
  );
});
it("Kişinin doğum yılı belgede geçiyorsa alıntı korunur", () => {
  expect(
    ask("Eğitmenin doğum yılı 1981 olarak kaydedildi.", "Eğitmenin doğum yılı kaçtır?")
      .answerMarkdown,
  ).toContain("1981");
});
it("Aynı kavramı iki belgede karşılaştırır, bağlantısız metinleri zorla birleştirmez", () => {
  const first = page("Enerji\nNedir?\nBir sistemin iş yapabilme kapasitesidir.");
  const second = page("Enerji\nNedir?\nİş yapma yeteneğini ifade eden fiziksel büyüklüktür.", 2);
  const other = page("Edat\nNedir?\nSözcükler arasında anlam ilgisi kuran öğedir.", 3);
  const r = studySummary([first, second, other], "linked");
  expect(r.answerMarkdown).toContain("Enerji · İki kaynaktaki tanım");
  expect(r.usedCitationIndices).toEqual(expect.arrayContaining([1, 2, 3]));
  expect(studySummary([first, other], "linked").answerMarkdown).toContain(
    "doğrudan bağ doğrulanamadı",
  );
});
it.each(["easy", "medium", "hard"] as const)(
  "Soruda ve ipucunda yanlış seçenek tekrarlanmaz · %s",
  (difficulty) => {
    const notes = Array.from({ length: 10 }, (_, i) => ({
      c: page("Metin", i + 1),
      title: "Başlık " + i,
      definition: "Ölçüm " + i + " için kullanılan araçtır.",
      example: "",
      why: "",
    }));
    const { questions } = assessment(notes, { difficulty, count: 10 }).assessment;
    expect(questions.some((q) => q.kind === "Hata bulma")).toBe(true);
    for (const q of questions)
      q.choices.forEach((c, i) => {
        if (i !== q.answer) expect(q.prompt + " " + (q.hint ?? "")).not.toContain(c);
      });
  },
);
it("Eski sınavlar aynı kaynakla açılır ve yenileri ayrı üretilir", () => {
  const options = { difficulty: "medium", count: 10 } as const;
  const key = artifactKey("TEST", "kaynak", options);
  for (const v of ["v3.6", "v3.7"] as const) {
    const old = artifactKey("TEST", "kaynak", options, v);
    expect(old).not.toBe(key);
    expect(matchesArtifact(old, "TEST", "kaynak", options)).toBe(true);
    expect(matchesArtifact(old, "TEST", "yeni", options)).toBe(false);
  }
});
it("Kanıt yokken model çağrılmaz, modelin açık ret yanıtı da ilgisiz bir alıntıya dönüşmez", async () => {
  const user = await db.user.create({
    data: { email: crypto.randomUUID() + "@example.test", name: "Deneme", passwordHash: "x" },
  });
  vi.stubEnv("LORN_NOTEBOOK_AI", "1");
  const model = vi
    .spyOn(runtime, "invokeStructuredJsonWithConfig")
    .mockResolvedValue(
      JSON.stringify({ answerMarkdown: "Belgede bu bilgi bulunamadı.", usedCitationIndices: [] }),
    );
  try {
    const run = (question: string) =>
      generateGroundedNotebookResponse({
        userId: user.id,
        mode: "QA",
        question,
        chunks: [page("Kütüphane 2022 yılında açıldı.")],
      });
    expect((await run("Kütüphanenin müdürünün doğum yılı kaçtır?")).route).toBe("missing");
    expect(model).not.toHaveBeenCalled();
    expect((await run("Kütüphane ne zaman açıldı?")).citations).toEqual([]);
    expect(model).toHaveBeenCalledTimes(1);
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await db.user.delete({ where: { id: user.id } });
  }
});
it("İyelik ekinden sonra gelen belirtme ekini tanır", () => {
  const answer = ask(
    "İstasyonda rüzgâr hızı anemometre ile ölçülür.",
    "Rüzgâr hızını ölçmek için hangi alet kullanılır?",
  );
  expect(answer.answerMarkdown).toContain("anemometre");
});
