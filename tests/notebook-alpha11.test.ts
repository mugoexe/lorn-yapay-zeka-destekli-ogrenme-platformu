// @vitest-environment node
import { analyzeNotebook } from "@/features/notebook-studio/analysis";
import { it, expect } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { db } from "@/server/db";
import {
  getNotebookWorkspaceData,
  addPastedSourceForUser,
  askNotebookQuestionForUser,
  uploadFileSourceToNotebook,
  generateNotebookSummaryForUser,
} from "@/features/notebook-studio/service";
import {
  generateStudioArtifactForUser,
  listNotebookStudioArtifacts,
} from "@/features/notebook-studio/studio-service";
import { updateAttempt, type Command } from "@/features/notebook-studio/attempt";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import { focus } from "@/server/ai/evidence";
import { measuredAnswer } from "@/server/ai/measurements";
import { studySummary } from "@/server/ai/summary-style";
import type { StudioFlashcardDeckOutput } from "@/server/ai/schemas/studio";

async function user() {
  const actor = await db.user.create({
    data: { name: "Öğrenci", email: crypto.randomUUID() + "@example.test", passwordHash: "x" },
  });
  return { ...actor, role: "STUDENT" as const };
}
async function setup() {
  const actor = await user();
  const { id: notebookId } = await db.notebook.create({
    data: { ownerId: actor.id, title: "Ders" },
  });
  return { actor, notebookId };
}
it("100 kaynağın seçimi, 250 mesajda ilk özel not ve eski materyaller", async () => {
  const { actor, notebookId } = await setup();
  for (let i = 1; i <= 100; i++) {
    await addPastedSourceForUser(
      {
        notebookId,
        title: "Belge " + i,
        content: "Bu belge " + i + " numaralı dersin açıklamasını içerir.",
      },
      actor,
    );
    if (i === 51 || i === 100) {
      const view = await getNotebookWorkspaceData(notebookId, actor);
      const parts = await retrieveSelectedNotebookChunks({ notebookId, whole: true });
      expect(view.sources).toHaveLength(i);
      expect(new Set(view.sources.filter((s) => s.isSelected).map((s) => s.id))).toEqual(
        new Set(parts.map((p) => p.sourceId)),
      );
    }
  }
  const another = await user();
  await db.notebook.update({ where: { id: notebookId }, data: { visibility: "PUBLIC" } });
  await db.notebookMessage.createMany({
    data: Array.from({ length: 250 }, (_, i) => ({
      notebookId,
      actorId: actor.id,
      content: "Mesaj " + i,
      role: "ASSISTANT",
      createdAt: new Date(1700000000000 + i * 1000),
      isSavedNote: i === 0,
    })),
  });
  const view = await getNotebookWorkspaceData(notebookId, actor);
  expect(view.messages).toHaveLength(80);
  expect(view.savedNotes.map((n) => n.content)).toEqual(["Mesaj 0"]);
  expect((await getNotebookWorkspaceData(notebookId, another)).savedNotes).toHaveLength(0);
  const { artifact } = await generateStudioArtifactForUser(
    { notebookId, artifactType: "REPORT" },
    actor,
  );
  const sample = await db.studioArtifact.findUniqueOrThrow({ where: { id: artifact.id } });
  await db.studioArtifact.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      ...sample,
      id: crypto.randomUUID(),
      createdAt: new Date(Date.now() + 100 + i),
    })),
  });
  const page = await listNotebookStudioArtifacts(notebookId, actor);
  expect(page.length).toBe(25);
  expect((await listNotebookStudioArtifacts(notebookId, actor, page.at(-1)!.id))[0]?.id).toBe(
    artifact.id,
  );
}, 30000);
it("10 Türkçe soru, her biri ayrı defterde", async () => {
  const cases: [string, string[], RegExp, number][] = [];
  const q = "Bu iki kaynakta Kuzey istasyonunun sıcaklığı konusunda çelişki var mı?";
  const a = "Kuzey istasyonunda sıcaklık 18 derece olarak ölçüldü.";
  cases.push(
    [q, [a, a.replace("18", "23")], /çelişiyor/, 2],
    [q, [a, "Sıcaklık Kuzey istasyonunda 23 derece olarak ölçüldü."], /çelişiyor/, 2],
    [
      "Kuzey istasyonunda hava sıcaklığı kaç dereceydi?",
      ["Kuzey istasyonunda hava sıcaklığı 18 derece, nem oranı yüzde 52 olarak ölçüldü."],
      /18 derece/,
      1,
    ],
    ["Kuzey istasyonunda nem oranı kaçtı?", [a], /bulunamadı/, 0],
    [
      "Kuzey istasyonunda 10 Mayıs günü hava sıcaklığı kaç dereceydi?",
      ["Kuzey istasyonunda 10 Mayıs günü hava sıcaklığı 18 derece olarak ölçüldü."],
      /18 derece/,
      1,
    ],
    [
      "Deneyde ipin uzunluğu kaç metre?",
      ["Deneyde ipin uzunluğu 150 cm olarak ölçüldü."],
      /1,5 metre/,
      1,
    ],
    [
      "Atölye hangi şehirde düzenlenecek?",
      ["Atölye Nisan’da yüz yüze düzenlenecek."],
      /şehir bilgisi bulunamadı/,
      0,
    ],
    ["Atölye hangi şehirde düzenlenecek?", ["Atölye Bursa’da yüz yüze düzenlenecek."], /Bursa/, 1],
    [
      "Merkez kampüste 2025 yılında öğrenci sayısı kaç kişiydi?",
      ["Merkez kampüste 2025 yılında öğrenci sayısı 120 kişi olarak kaydedildi."],
      /120 kişi/,
      1,
    ],
    [
      "Kuzey istasyonunda sıcaklık kaç dereceydi?",
      [
        "Kuzey istasyonunda sıcaklık 18 derece değildi. Kuzey istasyonunda sıcaklık 23 derece olarak düzeltildi.",
      ],
      /^Kuzey.*23 derece/,
      1,
    ],
  );
  for (const [question, texts, pattern, n] of cases) {
    const { actor, notebookId } = await setup();
    for (const [i, content] of texts.entries())
      await addPastedSourceForUser({ notebookId, title: "Kayıt " + i, content }, actor);
    const { message } = await askNotebookQuestionForUser(
      { notebookId, question, resetContext: true },
      actor,
    );
    expect.soft(message.content, question).toMatch(pattern);
    expect.soft(message.citations.length, question).toBe(n);
  }
}, 150000);
it("60 ek Türkçe örnek · ölçüm, eksik alan ve çelişki", () => {
  for (const place of ["Kıyı", "Dere", "Dağ", "Ova", "Yayla"]) {
    for (const n of [11, 12, 13, 14]) {
      const question = place + " istasyonunda sıcaklık kaç derece?";
      const src = place + " istasyonunda sıcaklık " + n + " derece ve nem yüzde 61 olarak ölçüldü.";
      const test = (...texts: string[]) =>
        measuredAnswer(
          focus(
            texts.map((content, i) => ({
              sourceTitle: "Gözlem",
              sourceId: String(i),
              refIndex: i + 1,
              pageNumber: 1,
              content,
              chunkId: String(i),
            })),
            question,
          ),
          question,
        );
      expect(test(src)?.answerMarkdown).toContain(n + " derece");
      expect(
        test(place + " istasyonunda nem yüzde 42 olarak ölçüldü.")?.usedCitationIndices,
      ).toEqual([]);
      expect(
        test(src, "Sıcaklık " + place + " istasyonunda 24 derece olarak ölçüldü.")
          ?.usedCitationIndices,
      ).toHaveLength(2);
    }
  }
});
it("Bağlantılı derste üç ve altı belge, iki yükleme sırası", () => {
  for (const size of [3, 6]) {
    const docs = Array.from({ length: size }, (_, i) => ({
      sourceTitle: "Belge " + i,
      sourceId: String(i),
      refIndex: i + 1,
      pageNumber: 1,
      content:
        "Bitkilerde ışık enerjisi ölçümü " + (i + 1) + " numaralı laboratuvarda gerçekleştirildi.",
      chunkId: String(i),
    }));
    for (const input of [docs, [...docs].reverse()]) {
      const r = studySummary(input, "linked");
      expect(r.usedCitationIndices.length).toBe(size);
      expect(r.answerMarkdown).toContain("Ortak ifadeler");
      expect(r.answerMarkdown).toContain("Kanıt sınırı");
    }
  }
});
it("7. soruya dönüş, yanlışın kaynağı, kişisel not, tek kart, arşiv ve kullanıcı ayrımı", async () => {
  const { actor, notebookId } = await setup();
  for (let i = 0; i < 10; i++)
    await addPastedSourceForUser(
      {
        notebookId,
        title: "Kaynak " + i,
        content:
          "Kavram " +
          i +
          "\nNedir?\nBitkilerin enerji dönüşümü sırasında ölçülen değişken " +
          i +
          " değerini belirtir.",
      },
      actor,
    );
  const { artifact } = await generateStudioArtifactForUser(
    { notebookId, artifactType: "TEST" },
    actor,
  );
  const deck = artifact.payload as StudioFlashcardDeckOutput;
  const exam = deck.assessment!;
  expect(exam.questions.length).toBe(10);
  let revision = 0;
  const send = async (command: Command) => {
    const result = await updateAttempt({ id: artifact.id, command, revision }, actor);
    revision = result.state.revision;
    return result;
  };
  for (let i = 0; i < 6; i++) {
    await send({ kind: "pick", choice: 0 });
    await send({ kind: "next" });
  }
  const resumed = await send({ kind: "read" });
  expect(resumed.state.position).toBe(6);
  expect(Object.keys(resumed.state.answers).length).toBe(6);
  const wrong = (exam.questions[6]!.answer + 1) % exam.questions[6]!.choices.length;
  await send({ kind: "pick", choice: wrong });
  await expect(
    updateAttempt({ id: artifact.id, command: { kind: "next" }, revision: 0 }, actor),
  ).rejects.toMatchObject({ statusCode: 409 });
  await send({ kind: "note", text: "Bunu tekrar çalışacağım." });
  const view = await getNotebookWorkspaceData(notebookId, actor);
  expect(view.savedNotes[0]?.role).toBe("NOTE");
  expect(view.savedNotes[0]?.citations[0]?.chunkId).toBe(artifact.proofs![6]!.chunkId);
  expect(view.messages).toHaveLength(0);
  const review = await send({ kind: "review" });
  await send({ kind: "review" });
  expect(await db.flashcard.count({ where: { setId: review.setId! } })).toBe(1);
  expect(await db.studyProgress.count({ where: { userId: actor.id } })).toBe(1);
  await expect(
    updateAttempt({ id: artifact.id, command: { kind: "read" }, revision }, await user()),
  ).rejects.toMatchObject({ statusCode: 404 });
  await db.notebookSource.updateMany({ where: { notebookId }, data: { isSelected: false } });
  expect((await send({ kind: "read" })).archived).toBe(true);
  await expect(send({ kind: "next" })).rejects.toMatchObject({ statusCode: 409 });
  await db.notebookSource.updateMany({ where: { notebookId }, data: { isSelected: true } });
  expect((await send({ kind: "read" })).state.answers[6]).toBe(wrong);
});
const dir = process.env.LORN_ALPHA11_COURSES;
it.runIf(dir)(
  "Altı ders sunumu, sınav çeşitliliği ve API örneği",
  async () => {
    const files = (await readdir(dir!)).filter((f) => f.endsWith(".pdf")).sort();
    expect(files.length).toBe(6);
    for (const file of files) {
      const { actor, notebookId } = await setup();
      await uploadFileSourceToNotebook(
        {
          notebookId,
          buffer: await readFile(dir + "/" + file),
          mimeType: "application/pdf",
          originalFilename: file,
        },
        actor,
      );
      const { artifact } = await generateStudioArtifactForUser(
        { notebookId, artifactType: "TEST" },
        actor,
      );
      const questions = (artifact.payload as StudioFlashcardDeckOutput).assessment!.questions;
      const stems = questions.map((q) =>
        ["Karşılaştırma", "Hata bulma"].includes(q.kind) ? q.kind : q.prompt.split("?")[0],
      );
      const max = Math.max(...stems.map((s) => stems.filter((x) => x === s).length));
      console.log(
        file.slice(0, 5),
        questions.map((q) => q.kind),
        max,
      );
      expect.soft(questions.length).toBe(10);
      expect.soft(new Set(questions.map((q) => q.kind)).size).toBeGreaterThanOrEqual(3);
      expect.soft(max).toBeLessThanOrEqual(4);
      for (const [i, q] of questions.entries()) {
        expect.soft(q.choices).toHaveLength(3);
        expect.soft(new Set(q.choices).size).toBe(3);
        expect.soft(q.feedback[q.answer]).toBe(artifact.proofs![i]!.excerpt);
        expect.soft(q.prompt).not.toContain("Tanım ipucu");
      }
      if (file.startsWith("03_")) {
        const summary = await generateNotebookSummaryForUser(
          { notebookId, summaryStyle: "linked" },
          actor,
        );
        const qa = await askNotebookQuestionForUser(
          { notebookId, question: "Retry ile Idempotency arasındaki farkı açıkla." },
          actor,
        );
        for (const { message } of [summary, qa]) {
          console.log(message.content.slice(-670));
          expect.soft(message.content).toMatch(/Karşı örnek/);
          expect
            .soft(message.citations.map((c) => c.pageNumber))
            .toEqual(expect.arrayContaining([33, 35]));
        }
      }
    }
  },
  120000,
);

it("Karşılaştırmada üç belgenin özgün alıntıları ve eşleşmeyen konu ayrılır", async () => {
  const { actor, notebookId } = await setup();
  const ids: string[] = [];
  for (const [i, content] of [
    "Deney verisi ilk gün kaydedildi.",
    "Deney verisi ikinci gün tekrarlandı.",
    "Gezi otobüsü akşam yola çıktı.",
  ].entries()) {
    ids.push(
      (await addPastedSourceForUser({ notebookId, title: "Belge " + i, content }, actor)).id,
    );
  }
  const data = await analyzeNotebook(
    { notebookId, left: ids[0], right: ids[1], others: [ids[2]], topic: "Deney" },
    actor,
  );
  if (data.kind !== "compare") throw Error("Karşılaştırma bekleniyordu");
  expect(data.sources).toHaveLength(3);
  expect(data.sources[2]?.excerpt).toEqual("");
  expect(data.common).toContain("deney");
  expect(data.diffs).toHaveLength(0);
});

it.runIf(dir)(
  "Üç ve altı gerçek PDF için kaynak kapsamı ve yükleme sırasından bağımsızlık",
  async () => {
    const files = (await readdir(dir!)).filter((f) => f.endsWith(".pdf")).sort();
    for (const size of [3, 6]) {
      const results: string[] = [];
      for (const reverse of [false, true]) {
        const actor = {
          ...(await db.user.create({
            data: {
              name: "Deney",
              email: crypto.randomUUID() + "@example.test",
              passwordHash: "x",
            },
          })),
          role: "STUDENT" as const,
        };
        const { id: notebookId } = await db.notebook.create({
          data: { ownerId: actor.id, title: "Ders" },
        });
        const group = files.slice(0, size);
        const ids: string[] = [];
        for (const file of reverse ? group.reverse() : group) {
          const { id } = await uploadFileSourceToNotebook(
            {
              notebookId,
              originalFilename: file,
              buffer: await readFile(dir + "/" + file),
              mimeType: "application/pdf",
            },
            actor,
          );
          ids.push(id);
        }
        const { message } = await generateNotebookSummaryForUser(
          { notebookId, summaryStyle: "linked" },
          actor,
        );
        expect(new Set(message.citations.map((c) => c.sourceId)).size).toBe(size);
        const data = await analyzeNotebook(
          { notebookId, left: ids[0], right: ids[1], others: ids.slice(2), topic: "API" },
          actor,
        );
        expect(data.kind === "compare" && data.sources.length).toBe(size);
        console.log(
          size,
          reverse,
          message.citations.length,
          message.content.match(/^### .*↔.*$/gm),
        );
        results.push(message.content.replace(/\[\d+\]/g, ""));
      }
      expect.soft(results[0]).toEqual(results[1]);
    }
  },
  120000,
);
