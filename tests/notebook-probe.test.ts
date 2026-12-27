import { expect, it } from "vitest";
import { db } from "@/server/db";
import {
  addPastedSourceForUser,
  askNotebookQuestionForUser,
  createNotebookForUser,
  generateNotebookSummaryForUser,
} from "@/features/notebook-studio/service";
it("Türkçe soru deneyi", async () => {
  const u = await db.user.create({
    data: { email: crypto.randomUUID() + "@lorn.test", name: "Deneme", passwordHash: "mock" },
  });
  const a = { ...u, role: "STUDENT" as const };
  const { id: notebookId } = await createNotebookForUser(
    { title: "Deney notları", folderId: null, description: "" },
    a,
  );
  for (const [title, content] of [
    [
      "Bitkiler",
      "Fotosentez kloroplastlarda gerçekleşir. Bitkiler ışık enerjisini kimyasal enerjiye dönüştürür. Bu süreçte oksijen açığa çıkar.",
    ],
    [
      "Gruplar",
      "Deneyde A grubu 18 fide ile çalıştı. B grubu 27 fide ile çalıştı. Her iki grup eşit miktarda su kullandı.",
    ],
    [
      "İstasyon",
      "Ölçümler her sabah aynı saatte yapıldı. Gözlemciler yaprak renklerini düzenli olarak kaydetti. ".repeat(
        5,
      ) + "Spektrometre 532 nanometreye ayarlandı.",
    ],
  ] as const)
    await addPastedSourceForUser({ notebookId, title, content, sourceType: "TEXT" }, a);
  let i = 0;
  const patterns = [/kloroplast/i, /45 fide/, /bulunamadı/, /bulunamadı/, /532/, /kimyasal/i];
  for (const question of [
    "Fotosentez nerede gerçekleşir?",
    "İki grupta toplam kaç fide vardı?",
    "Fotosentez hangi yıl keşfedildi?",
    "Mars'ın kaç uydusu var?",
    "Spektrometre kaç nanometreye ayarlandı?",
    "Işık enerjisi neye dönüşür?",
  ]) {
    const m = await askNotebookQuestionForUser({ notebookId, question }, a);
    expect.soft(m.message.content).toMatch(patterns[i]!);
    expect.soft(m.message.citations.length > 0).toBe(i !== 2 && i !== 3);
    if (i === 4) expect.soft(m.message.citations[0]?.excerpt).toContain("532");
    i++;
    console.log(
      question,
      m.model,
      m.message.content,
      m.message.citations.map((c) => c.sourceTitle),
    );
  }
  const summary = await generateNotebookSummaryForUser({ notebookId }, a);
  expect(summary.message.citations).toHaveLength(3);
  expect(summary.message.content).toContain("532");
}, 180000);

import { semanticScores } from "@/server/documents/semantic";
it.runIf(process.env.LORN_NOTEBOOK_AI === "1")(
  "Anlamsal arama ortak kelime olmadan kalbi bulur",
  async () => {
    const scores = await semanticScores("Yürek ne işe yarar?", [
      "Ağaçlar yeşildir.",
      "Kalp kan pompalar.",
    ]);
    console.log("Vektör puanları", scores);
    expect(scores[1]).toBeGreaterThan(scores[0]!);
  },
  60000,
);

import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
it("Bölüm başlıkları 60 sayfalı belgede örnekleme sırasında korunur", async () => {
  const u = await db.user.create({
    data: { email: crypto.randomUUID() + "@lorn.test", name: "Kitap", passwordHash: "x" },
  });
  const { id: notebookId } = await db.notebook.create({ data: { ownerId: u.id, title: "Fizik" } });
  const { id: sourceId } = await db.notebookSource.create({
    data: { notebookId, title: "Deney", contentHash: "demo", pageCount: 60 },
  });
  await db.sourceChunk.createMany({
    data: Array.from({ length: 60 }, (_, i) => ({
      sourceId,
      notebookId,
      chunkIndex: i,
      pageNumber: i + 1,
      content: (i % 10 === 0 ? "Bölüm " + (i / 10 + 1) + " · Deney\n" : "") + "Deney gözlemi " + i,
      embeddingJson: "[]",
    })),
  });
  const pages = await retrieveSelectedNotebookChunks({ notebookId, sections: true, topK: 24 });
  expect(pages).toHaveLength(24);
  expect(new Set(pages.map((x) => x.section)).size).toBe(6);
  expect(pages.at(-1)?.pageNumber).toBe(60);
  expect(pages.every((p) => p.sampled)).toBe(true);
  await db.user.delete({ where: { id: u.id } });
});
