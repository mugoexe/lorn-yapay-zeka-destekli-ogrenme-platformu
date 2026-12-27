// @vitest-environment node
import { it, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { ingestUploadedFileBuffer } from "@/server/documents/ingest";
import { chunkDocumentPages } from "@/server/documents/chunker";
import { readScans } from "@/server/documents/ocr";
import { supported, focus, sections, answerFromText } from "@/server/ai/evidence";
import type { PromptChunkContext } from "@/server/ai/prompts/notebook";

it.each([
  ["scan", 1],
  ["mixed", 2],
] as const)(
  "OCR %s PDF sayfasını korur",
  async (name, n) => {
    const doc = await ingestUploadedFileBuffer({
      originalFilename: name + ".pdf",
      mimeType: "application/pdf",
      buffer: await readFile("tests/fixtures/" + name + ".pdf"),
    });
    expect(doc.ocrPages).toEqual([n]);
    expect(doc.pageCount).toBe(n);
    const text = doc.chunks.find((c) => c.pageNumber === n)?.content;
    expect(text).toContain("742");
    expect(text).toContain("23");
    expect(text).toMatch(/sıcaklığı/i);
    if (n === 2) expect(doc.chunks[0]?.content).toContain("Gözlem");
  },
  30000,
);
it("OCR kaynak sınırı", async () => {
  await expect(readScans("unused", Array(21).fill(1))).rejects.toMatchObject({ code: "OCR_LIMIT" });
});
it("Paragraflar arası metin korunur", () => {
  const text = "Örnek ".repeat(68) + "bitti. " + "Anahtar ".repeat(80);
  const chunks = chunkDocumentPages([{ pageNumber: 1, text }], 800, 120);
  expect(chunks.map((c) => c.content).join(" ")).toContain("Anahtar ".repeat(65));
});
const sample: PromptChunkContext = {
  chunkId: "c",
  sourceId: "s",
  sourceTitle: "Fizik",
  refIndex: 1,
  pageNumber: 1,
  content: "Akım şiddeti 12 amper olarak ölçüldü.",
};
it.each([
  "Akım şiddeti 18 amper [1]",
  "Akım şiddeti 12 amper [7]",
  "Akım şiddeti 12 amper",
  "Volkanlar kül püskürtür [1]",
  "Akım şiddeti 12 amper [1]\nSıcaklık arttı.",
])("Desteksiz yanıtı engeller %s", (answerMarkdown) => {
  expect(
    supported({ answerMarkdown, usedCitationIndices: [1] }, [sample], "Akım şiddeti kaç amper?"),
  ).toBe(false);
});
it("Çok bölümlü özet son sayfayı içerir", () => {
  const pages = Array.from({ length: 15 }, (_, i) => ({
    ...sample,
    pageNumber: i + 1,
    refIndex: i + 1,
    content: "Bölüm " + (i + 1) + "\nÖlçüm sonucu " + (50 + i) + " amper.",
  }));
  const s = sections(focus(pages, ""));
  expect(s.usedCitationIndices).toHaveLength(15);
  expect(s.answerMarkdown).toContain("64 amper");
});
it("Ölçü birimlerini birbirine eklemez", () => {
  const q = "Toplam kaç amper ölçüldü?";
  expect(
    answerFromText(focus([{ ...sample, content: "Ölçüm 2 amper ve 5 volt." }], q), q)
      .usedCitationIndices,
  ).toEqual([]);
});
it("Farklı cümleye ait sayı aynı atıfta olsa da kabul edilmez", () => {
  const p = { ...sample, content: "İlk testte 76 kişi vardı. Son testte 24 kişi vardı." };
  expect(
    supported(
      { answerMarkdown: "İlk testte 24 kişi vardı. [1]", usedCitationIndices: [1] },
      [p],
      "İlk testte kaç kişi vardı?",
    ),
  ).toBe(false);
});
it("Eş anlamlı sözcükler model yokken de ilgili metni bulur", () => {
  const q = "Hafıza ne işe yarar?";
  expect(
    answerFromText(focus([{ ...sample, content: "Bellek bilgiyi saklar." }], q), q).answerMarkdown,
  ).toContain("saklar");
});
