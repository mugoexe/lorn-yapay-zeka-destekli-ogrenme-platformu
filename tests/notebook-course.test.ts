// @vitest-environment node
import { it, expect } from "vitest";
import { db } from "@/server/db";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import {
  createNotebookForUser,
  uploadFileSourceToNotebook,
  askNotebookQuestionForUser,
  generateNotebookSummaryForUser,
} from "@/features/notebook-studio/service";
import { podcast } from "@/features/notebook-studio/audio";
import {
  generateStudioArtifactForUser,
  approveDeck,
} from "@/features/notebook-studio/studio-service";
const file = process.env.LORN_COURSE_PDF;
it.runIf(file)(
  "42 slaytlı dersin tamamı",
  async () => {
    const u = await db.user.create({
      data: { name: "Test", email: crypto.randomUUID() + "@lorn.test", passwordHash: "test" },
    });
    const actor = { ...u, role: "STUDENT" as const };
    try {
      const { id: notebookId } = await createNotebookForUser(
        { title: "Ders", description: "", folderId: null },
        actor,
      );
      const source = await uploadFileSourceToNotebook(
        {
          notebookId,
          originalFilename: basename(file!),
          mimeType: "application/pdf",
          buffer: await readFile(file!),
        },
        actor,
      );
      const chunks = await db.sourceChunk.findMany({
        where: { sourceId: source.id },
        orderBy: { chunkIndex: "asc" },
      });
      expect(new Set(chunks.map((c) => c.pageNumber)).size).toBe(42);
      const out = [];
      for (const question of [
        "bu pdf i bana özetle",
        "bu kaynaktan özet çıkar",
        "Authentication ile Authorization farkı nedir?",
        "Exponential Backoff konusunu örnekle açıkla",
        "GET ve POST farkı nedir?",
        "429 durumunda ne yapılmalı?",
        "Timeout nedir?",
      ]) {
        const r = await askNotebookQuestionForUser({ notebookId, question }, actor);
        out.push({
          question,
          model: r.model,
          text: r.message.content,
          pages: r.message.citations.map((c) => c.pageNumber),
        });
        console.log(question, r.model, r.message.content.length, r.message.citations.length);
      }
      const summary = await generateNotebookSummaryForUser({ notebookId }, actor);
      expect(summary.message.content).toEqual(out[0]!.text);
      expect(out[1]!.text).toBe(out[0]!.text);
      for (const r of out.slice(0, 2)) {
        expect(r.text).toContain("42 sayfa incelendi");
        expect(r.text).not.toMatch(/Bu metni özetle|YZP205|KODU OKUYALIM|Teknik kavram|HAFTA 3/);
        for (const key of [
          "GET",
          "POST",
          "HTTP Header",
          "Request Body",
          "JSON",
          "Authentication",
          "Authorization",
          "Structured Output",
          "429",
          "Timeout",
          "Retry",
          "Exponential Backoff",
          "Idempotency",
          "Kendini dene",
        ])
          expect(r.text).toContain(key);
        expect(new Set(r.pages).size).toBeGreaterThan(30);
        expect(r.pages).toEqual(expect.arrayContaining([11, 18, 19, 26, 34, 36, 40, 42]));
        if (process.env.LORN_NOTEBOOK_AI === "1")
          expect(r.model).toBe("ollama:" + (process.env.LORN_NOTEBOOK_MODEL || "qwen2.5:7b"));
      }
      for (const [i, pages, pattern] of [
        [2, [18, 19], /hangi kaynak/],
        [3, [34], /1 sn → 2 sn → 4 sn/],
        [4, [11], /okumak/],
        [5, [26, 36], /Bekle/],
        [6, [32], /30 saniye/],
      ] as const) {
        expect(out[i]!.pages).toEqual(expect.arrayContaining([...pages]));
        expect(out[i]!.text).toMatch(pattern);
      }
      const styles: Record<string, string> = { detailed: summary.message.content };
      for (const [summaryStyle, label] of [
        ["short", "Kısa özet"],
        ["exam", "Sınava hazırlık"],
        ["academic", "Akademik özet"],
      ] as const) {
        const r = await generateNotebookSummaryForUser({ notebookId, summaryStyle }, actor);
        const text = r.message.content;
        expect(text).toContain("### " + label);
        expect(r.cacheHit).toBe(false);
        expect(r.message.citations.length).toBeGreaterThan(0);
        for (const match of text.matchAll(/\[(\d+)\]/g))
          expect(r.message.citations.find((c) => c.index === Number(match[1]))?.pageNumber).toBe(
            Number(match[1]),
          );
        const viaChat = await askNotebookQuestionForUser(
          {
            notebookId,
            question: "Bu PDF için " + label.toLocaleLowerCase("tr") + " hazırla",
            summaryStyle: "detailed",
          },
          actor,
        );
        expect(viaChat.message.content).toBe(text);
        expect(viaChat.cacheHit).toBe(true);
        styles[summaryStyle] = text;
      }
      expect(new Set(Object.values(styles)).size).toBe(4);
      expect(styles.short!.length).toBeLessThan(1000);
      expect(styles.exam).toContain("### Cevap anahtarı");
      expect(styles.academic).toContain("### Kavramlar arasındaki ilişkiler");
      const studio = [];
      for (const artifactType of ["FLASHCARDS", "MIND_MAP", "AUDIO_OVERVIEW"] as const) {
        const r = await generateStudioArtifactForUser({ notebookId, artifactType }, actor);
        const payload = r.artifact.payload;
        if ("cards" in payload) {
          expect(payload.cards).toHaveLength(21);
          expect(new Set(payload.cards.map((c) => c.term)).size).toBe(21);
          expect(payload.cards.map((c) => c.term)).toEqual(
            expect.arrayContaining([
              "Authentication",
              "Authorization",
              "Retry",
              "Idempotency",
              "Exponential Backoff",
            ]),
          );
          for (const [i, card] of payload.cards.entries()) {
            const proof = r.artifact.proofs![i]!;
            const chunk = chunks.find((c) => c.id === proof.chunkId)!;
            const text = chunk.content.replace(/\s+/g, " ");
            expect(card.hint.length).toBeGreaterThan(10);
            expect(text).toContain(card.hint);
            expect(text).toContain(card.definition);
            expect(proof.pageNumber).toBe(chunk.pageNumber);
          }
          const id = await approveDeck(
            r.artifact.id,
            payload.cards.map((_, i) => i),
            actor,
          );
          const saved = await db.studySet.findUniqueOrThrow({
            where: { id },
            include: { cards: true },
          });
          expect(saved.cards).toHaveLength(21);
          expect(saved.cards.every((c) => c.hint && c.sourcePageRef && c.evidenceJson)).toBe(true);
          for (const card of payload.cards)
            expect(card.term).not.toMatch(/Hafta|YZP205|[{}"]|Teknik kavram|DERS/);
        }
        if ("turns" in payload) {
          const refs = payload.turns.flatMap((t) =>
            t.sourceRef.split(" · s.")[1]!.split(", ").map(Number),
          );
          expect(new Set(refs).size).toBeGreaterThanOrEqual(21);
          expect(payload.turns).toHaveLength(24);
          expect(payload.turns.at(-1)!.sourceRef).toContain("s.41");
          expect(payload.turns.some((t) => t.text.includes("1 sn → 2 sn → 4 sn"))).toBeTruthy();
          expect(
            new Set(payload.turns.filter((t) => t.speaker === "OGRENCI").map((t) => t.text)).size,
          ).toBe(12);
          if (process.env.LORN_MP3_RESULT) {
            const audio = await podcast(r.artifact.id, actor, undefined, "piper");
            expect(audio.subarray(0, 3).toString()).toBe("ID3");
            await writeFile(process.env.LORN_MP3_RESULT, audio);
          }
        }
        if ("branches" in payload) {
          expect(payload.branches.flatMap((b) => b.children)).toHaveLength(21);
          expect(payload.links!.length).toBeGreaterThanOrEqual(12);
          for (const link of payload.links!) {
            expect(link.from).not.toBe(link.to);
            const page = Number(link.sourceRef.split(" · s.")[1]);
            const text = chunks.find((c) => c.pageNumber === page)!.content.replace(/\s+/g, " ");
            expect(text).toContain(link.evidence);
            expect(text).toContain(link.from);
          }
          expect(
            payload.links!.some((l) => l.from === "Idempotency" && l.to === "Retry"),
          ).toBeTruthy();
          for (const b of payload.branches) expect(b.label).not.toContain(".pdf");
        }
        studio.push(payload);
      }
      if (process.env.LORN_RESULT)
        await writeFile(process.env.LORN_RESULT, JSON.stringify({ out, studio, styles }));
    } finally {
      await db.user.delete({ where: { id: u.id } });
    }
  },
  300000,
);

import { intent, guide, courseConcepts, teach } from "@/server/ai/course";
it.each([
  ["bu pdf i bana özetle", "summary"],
  ["bu kaynaktan özet çıkar", "summary"],
  ["PDF’yi özetler misin?", "summary"],
  ["Özetleme servisi nedir?", "qa"],
  ["X ile Y arasındaki fark nedir?", "compare"],
  ["İstemciyi örnekle açıkla", "explain"],
  ["Toplam kaç kişi var?", "qa"],
])("Niyet %s", (q, k) => expect(intent(q!)).toBe(k));
const pages = ["Sınıflandırma", "Ağaçlar", "Yapraklar", "Çiçekler"].map((title, i) => ({
  sourceId: "a",
  sourceTitle: "Botanik",
  pageNumber: i + 1,
  refIndex: i + 1,
  chunkId: "c" + i,
  content: [
    "HAFTA 9",
    title,
    "Teknik kavram • Bitkiler",
    "Nedir? 1",
    "Burada örnek",
    "tanımı bulunuyor.",
    "Örnek 2",
    "Bahçe örneği.",
    "Neden önemli? 3",
    "Türleri ayırır.",
    "Kurs • Biyoloji " + i,
  ].join("\n"),
}));
it("Konu, örnek ve gerekçeyi birleştirir. Alt bilgi ve kodu ayırır", () => {
  expect(courseConcepts(pages)).toHaveLength(4);
  const result = teach(pages, "Ağaçlar ve Yapraklar karşılaştır");
  expect(result?.usedCitationIndices).toEqual([2, 3]);
  expect(result?.answerMarkdown).toContain("Burada örnek tanımı");
  expect(result?.answerMarkdown).toContain("Bahçe örneği.");
  expect(result?.answerMarkdown).toContain("Türleri ayırır.");
  expect(guide(pages).answerMarkdown).not.toMatch(/Kurs •|HAFTA 9|Teknik kavram/);
});
it("Özet son bölümü işler, kod örneğini komut saymaz", () => {
  const result = guide([
    ...pages,
    {
      ...pages[0]!,
      pageNumber: 55,
      refIndex: 55,
      content: 'Ödev\n{\n"input": "Bu metni özetle."\n}\nBitki türlerini sırala.',
    },
  ]);
  expect(result.answerMarkdown).toContain("Bitki türlerini sırala.");
  expect(result.answerMarkdown).not.toContain("Bu metni özetle");
  expect(result.usedCitationIndices).toContain(55);
});
import { answerFromText, focus, missing } from "@/server/ai/evidence";
it("Bir sayı veya aynı isim tek başına kişinin kim olduğunu kanıtlamaz", () => {
  const q = "Belgeleri kim hazırladı?";
  const reply = (content: string) => answerFromText(focus([{ ...pages[0]!, content }], q), q);
  expect(reply("Arşivde 40 belge saklanıyor.")).toEqual(missing);
  expect(reply("Belgeleri Merve hazırladı.").answerMarkdown).toContain("Merve");
});

import { pronounce } from "@/features/notebook-studio/pronounce";
import { studySummary, requestedStyle } from "@/server/ai/summary-style";
import { relations } from "@/server/ai/study-material";
import { notebookSummaryRequestSchema } from "@/features/notebook-studio/schemas";
it("Özet türü açık isteğe göre değişir. Geçersiz değerler reddedilir", () => {
  expect(requestedStyle("Kısa özet çıkar", "academic")).toBe("short");
  expect(requestedStyle("Detaylı özetle", "exam")).toBe("detailed");
  expect(requestedStyle("Özetle", "exam")).toBe("exam");
  expect(
    notebookSummaryRequestSchema.safeParse({ notebookId: "n", summaryStyle: "extra" }).success,
  ).toBe(false);
});
it("Aynı kelimeyi paylaşan farklı kaynaklardan ilişki uydurmaz", () => {
  const first = { ...pages[0]!, content: "Kök\nNedir?\nYaprak için su alır." };
  const other = { ...pages[1]!, sourceId: "other", content: "Yaprak\nNedir?\nFotosentez yapar." };
  expect(relations(courseConcepts([first, other]))).toEqual([]);
  expect(relations(courseConcepts([first, { ...other, sourceId: "a" }]))).toHaveLength(1);
});
it("Kavram etiketi olmayan düz metinde dört tür de kaynak gösterir", () => {
  const plain = [{ ...pages[0]!, content: "Arşiv binası 1987 yılında hizmete açıldı." }];
  for (const style of ["short", "detailed", "academic", "exam"] as const)
    expect(studySummary(plain, style).usedCitationIndices).toEqual([1]);
});
it("Türkçe okuma için süre ve kısaltmaları açar", () => {
  expect(pronounce("API 1 sn → 2 sn")).toContain("1 saniye");
  expect(pronounce("HTTPS JSON")).not.toMatch(/HTTPS|JSON/);
});
