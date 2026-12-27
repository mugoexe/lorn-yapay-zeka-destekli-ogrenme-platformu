import { it, expect } from "vitest";
import { db } from "@/server/db";
import { retrieveSelectedNotebookChunks as retrieve } from "@/server/documents/retriever";
import { computeLocalEmbedding } from "@/server/documents/chunker";

it("Uzun PDF bölümlerinde örnekleme ve özgül kavram araması", async () => {
  const user = await db.user.create({
    data: { email: crypto.randomUUID() + "@lorn.test", name: "Benchmark", passwordHash: "test" },
  });
  try {
    const { id: notebookId } = await db.notebook.create({
      data: { ownerId: user.id, title: "Ders" },
    });
    const { id: sourceId } = await db.notebookSource.create({
      data: { notebookId, title: "Ders.pdf", contentHash: "sample", pageCount: 1200 },
    });
    const content =
      "İstatistik ve makine öğrenmesi dersindeki örnekler ile model başarımını değerlendirme. ".repeat(
        16,
      );
    const embeddingJson = JSON.stringify(computeLocalEmbedding(content));
    for (let i = 0; i < 1200; i += 100)
      await db.sourceChunk.createMany({
        data: Array.from({ length: 100 }, (_, j) => ({
          sourceId,
          notebookId,
          chunkIndex: i + j,
          pageNumber: i + j + 1,
          content: content + (i + j === 1141 ? " Spektrometre" : ""),
          embeddingJson,
        })),
      });
    for (const query of ["", "Spektrometre ölçümünde optik kırılma nasıl gerçekleşir"]) {
      const times: number[] = [];
      const runs = process.env.LORN_BENCH ? 8 : 1;
      for (let i = 0; i < runs; i++) {
        const start = performance.now();
        const result = await retrieve({ notebookId, query, topK: 6 });
        times.push(performance.now() - start);
        expect(result).toHaveLength(6);
        expect(result[0]?.pageNumber).toBe(query ? 1142 : 1);
      }
      if (runs > 1)
        console.log(query ? "search" : "summary", times.slice(1).sort((a, b) => a - b)[3], "ms");
    }
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
}, 30000);
