// @vitest-environment node
import { it, expect } from "vitest";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  uploadFileSourceToNotebook,
  generateNotebookSummaryForUser,
} from "@/features/notebook-studio/service";
import { generateStudioArtifactForUser } from "@/features/notebook-studio/studio-service";
import { courseConcepts } from "@/server/ai/course";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import { podcast } from "@/features/notebook-studio/audio";
const dir = process.env.LORN_TEST_COURSES;
const dest = process.env.LORN_COURSE_REPORT;
it.runIf(dir)(
  "Ders dosyaları · akademik sentez ve podcast",
  async () => {
    const files = (await readdir(dir!)).filter((s) => s.endsWith(".pdf")).sort();
    expect(files.length).toBeGreaterThanOrEqual(2);
    if (dest) await mkdir(dest, { recursive: true });
    for (const file of files) {
      const user = await db.user.create({
        data: { name: "Ders", email: crypto.randomUUID() + "@example.test", passwordHash: "test" },
      });
      const actor = { ...user, role: "STUDENT" as const };
      try {
        const { id: notebookId } = await createNotebookForUser(
          { title: "Ders notu", description: "", folderId: null },
          actor,
        );
        await uploadFileSourceToNotebook(
          {
            notebookId,
            originalFilename: file,
            mimeType: "application/pdf",
            buffer: await readFile(join(dir!, file)),
          },
          actor,
        );
        const chunks = await retrieveSelectedNotebookChunks({ notebookId, whole: true });
        const concepts = courseConcepts(chunks);
        const pages = new Set(chunks.map((p) => p.pageNumber)).size;
        const result = await generateNotebookSummaryForUser(
          { notebookId, summaryStyle: "academic" },
          actor,
        );
        const audio = await generateStudioArtifactForUser(
          { notebookId, artifactType: "AUDIO_OVERVIEW" },
          actor,
        );
        const { payload } = audio.artifact;
        if (!("turns" in payload)) throw Error();
        const text = result.message.content;
        const refs = result.message.citations.map((c) => [c.index, c.pageNumber]);
        console.log(file.slice(0, 12), pages, concepts.length, refs.length, payload.turns.length);
        if (dest)
          await writeFile(
            join(dest, file + ".json"),
            JSON.stringify({
              file,
              pages,
              concepts: concepts.map((p) => p.title),
              refs,
              text,
              turns: payload.turns,
              model: result.model,
              chunks: chunks.map((c) => [c.pageNumber, c.content]),
            }),
          );
        expect.soft(payload.turns.length % 2).toBe(0);
        const prompts = payload.turns.filter((t) => t.speaker === "OGRENCI").map((t) => t.text);
        expect.soft(new Set(prompts).size).toBe(prompts.length);
        for (const [i, t] of payload.turns.entries()) {
          expect.soft(t.speaker).toBe(i % 2 ? "ANLATICI" : "OGRENCI");
          expect.soft(t.text).not.toMatch(/[\p{Co}�]/u);
          for (const n of t.sourceRef.split(" · s.").at(-1)!.split(", "))
            expect.soft(chunks.some((c) => c.pageNumber === Number(n))).toBe(true);
        }
        expect.soft(text.length).toBeGreaterThan(200);
        for (const cite of result.message.citations)
          expect
            .soft(
              chunks.some((c) => c.chunkId === cite.chunkId && c.pageNumber === cite.pageNumber),
            )
            .toBe(true);
        if (dest && process.env.LORN_COURSE_AUDIO === "1")
          await writeFile(
            join(dest, file + ".mp3"),
            await podcast(audio.artifact.id, actor, undefined, "piper"),
          );
      } finally {
        await db.user.delete({ where: { id: user.id } });
      }
    }
  },
  900000,
);

import { readingNotes } from "@/server/ai/reading";
import { studySummary } from "@/server/ai/summary-style";
import { podcastScript } from "@/server/ai/study-material";
const page = (content: string, n: number, sourceId = "a") => ({
  content,
  refIndex: n,
  pageNumber: n + 4,
  chunkId: String(n),
  sourceTitle: "Not",
  sourceId,
});
const samples = [
  page(
    "23.09.2024\n\uf07d Medyan (Ortanca): Küçükten büyüğe dizilen\nsayıların ortasındaki değerdir.",
    1,
  ),
  page(
    "DENEY-3 HAREKET\nAmaç:\nEğik düzlemde hareket eden bir aracın hız ve ivmesini incelemek.\nŞekil 1. x = 2.",
    2,
  ),
  page(
    "Hareket nasıl tanımlanır?\nBir cismin konumunun zaman içinde değişmesine hareket denir.",
    3,
  ),
];
it("Sayfa içindeki satırları birleştirir ve deney amacını korur", () => {
  const a = readingNotes(samples);
  expect(a.map((n) => n.c.pageNumber)).toEqual([5, 6, 7]);
  expect(a[0]?.definition).toContain("dizilen sayıların");
  expect(a[1]?.question).toContain("hareket");
  expect(a[2]?.question).toEqual("Hareket nasıl tanımlanır?");
  expect(a.map((n) => n.definition).join(" ")).not.toMatch(/2024|Şekil|\p{Co}/u);
});
it("Parçaları ve farklı kaynakları yanlış birleştirmez", () => {
  expect(
    readingNotes([
      page("Ölçümlerin normal olarak", 1),
      page("dağılması istatistikte çok sık rastlanan bir durumdur.", 2, "b"),
    ]),
  ).toEqual([]);
  expect(podcastScript([page("x = 21", 1)], "Formül")).toBeUndefined();
});
it("Özet ve ses, sıra numarasıyla PDF sayfasını ayırır", () => {
  expect(new Set(studySummary(samples, "academic").usedCitationIndices)).toEqual(
    new Set([1, 2, 3]),
  );
  expect(
    podcastScript(samples, "Not")
      ?.turns.filter((t) => t.speaker === "ANLATICI")
      .map((t) => t.sourceRef),
  ).toEqual(["Not · s.5", "Not · s.6", "Not · s.7"]);
});
