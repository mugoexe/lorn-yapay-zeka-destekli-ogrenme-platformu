// @vitest-environment node
import { it, expect, vi } from "vitest";
import { db } from "@/server/db";
import { GET } from "@/app/api/source/[chunk]/route";
import { POST } from "@/app/api/coach/route";
import { randomUUID } from "node:crypto";
import { ingestUploadedFileBuffer } from "@/server/documents/ingest";

import { getOptionalActor, requireAuth } from "@/server/auth/guards";
import {
  approveDeck,
  generateStudioArtifactForUser,
} from "@/features/notebook-studio/studio-service";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
vi.mock("@/server/auth/guards", async (orig) => ({
  ...(await orig<typeof import("@/server/auth/guards")>()),
  getOptionalActor: vi.fn(),
  requireAuth: vi.fn(),
}));
it("20 sayfa bağında erişim, sürüm, alıntı ve onay kontrolü", async () => {
  const u = await db.user.create({
    data: { name: "Pilot", email: randomUUID() + "@test.com", passwordHash: "x" },
  });
  const actor = { ...u, role: "STUDENT" as const };
  vi.mocked(getOptionalActor).mockResolvedValue(actor);
  vi.mocked(requireAuth).mockResolvedValue(actor);
  try {
    // Valid PDF with a cross-reference table and one searchable sentence per page.
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Count 20 /Kids [" +
        Array.from({ length: 20 }, (_, i) => 4 + 2 * i + " 0 R").join(" ") +
        "] >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ];
    for (let i = 1; i <= 20; i++) {
      const stream =
        "BT /F1 12 Tf 25 600 Td (Gerilim " +
        i +
        ": Potansiyel farkin birimi volttur. Akim " +
        i +
        ": Birim zamandaki yuk.) Tj ET";
      objects.push(
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 610 810] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
          (3 + i * 2) +
          " 0 R >>",
        "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
      );
    }
    let text = "%PDF-1.4\n";
    const offsets = ["0000000000 65535 f "];
    for (const [i, obj] of objects.entries()) {
      offsets.push(String(text.length).padStart(10, "0") + " 00000 n ");
      text += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
    }
    text +=
      "xref\n0 " +
      offsets.length +
      "\n" +
      offsets.join("\n") +
      "\ntrailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      text.length +
      "\n%%EOF\n";
    const doc = await ingestUploadedFileBuffer({
      originalFilename: "A.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(text),
    });
    expect(doc.pageCount).toBe(20);
    const { storagePath: file, contentHash: v } = doc;
    const { id: notebookId } = await db.notebook.create({
      data: { ownerId: u.id, title: "Örnek not" },
    });
    const source = await db.notebookSource.create({
      data: { notebookId, storagePath: file, title: "A.pdf", contentHash: v, pageCount: 20 },
    });
    const get = (id: string, p: number, version = v) =>
      GET(
        new Request("http://localhost/api/source/" + id + "?v=" + version + "&p=" + p, {
          headers: { range: "bytes=0-4" },
        }),
        { params: Promise.resolve({ chunk: id }) },
      );
    let chunkId = "";
    for (let i = 1; i <= 20; i++) {
      const row = await db.sourceChunk.create({
        data: {
          notebookId,
          sourceId: source.id,
          pageNumber: i,
          chunkIndex: i,
          content: doc.chunks.find((c) => c.pageNumber === i)!.content,
        },
      });
      expect(row.content).toContain("Gerilim " + i + ":");
      chunkId = row.id;
      const res = await get(row.id, i);
      expect(res.status).toBe(206);
      expect(await res.text()).toBe("%PDF-");
      expect((await get(row.id, i + 1)).status).toBe(404);
    }
    expect((await get(chunkId, 20, "stale")).status).toBe(404);
    vi.mocked(getOptionalActor).mockResolvedValue(null);
    expect((await get(chunkId, 20)).status).toBe(404);
    vi.mocked(getOptionalActor).mockResolvedValue(actor);
    const ask = (quote: string) =>
      POST(
        new Request("http://localhost/api/coach", {
          method: "POST",
          body: JSON.stringify({ chunkId, quote, version: v, mode: "hint" }),
        }),
      );
    expect((await ask("İlgisiz cümle")).status).toBe(400);
    expect((await ask("Potansiyel farkin")).status).toBe(200);
    const { artifact } = await generateStudioArtifactForUser(
      { notebookId, artifactType: "FLASHCARDS" },
      actor,
    );
    expect(await db.studySet.count({ where: { ownerId: u.id } })).toBe(0);
    await db.notebookSource.update({ where: { id: source.id }, data: { isSelected: false } });
    await expect(approveDeck(artifact.id, [0], actor)).rejects.toMatchObject({ statusCode: 409 });
    expect((await get(chunkId, 20)).status).toBe(404);
    await db.notebookSource.delete({ where: { id: source.id } });
    expect((await get(chunkId, 20)).status).toBe(404);
  } finally {
    await db.user.delete({ where: { id: u.id } });
  }
});
it("2500 parça sonrasındaki Türkçe karşılık da aranır", async () => {
  const u = await db.user.create({
    data: { name: "Pilot", email: randomUUID() + "@test.com", passwordHash: "x" },
  });
  try {
    const { id: notebookId } = await db.notebook.create({
      data: { ownerId: u.id, title: "Örnek not" },
    });
    const { id: sourceId } = await db.notebookSource.create({
      data: { notebookId, title: "Uzun ders", contentHash: "demo" },
    });
    await db.sourceChunk.createMany({
      data: Array.from({ length: 2501 }, (_, i) => ({
        notebookId,
        sourceId,
        chunkIndex: i,
        pageNumber: i + 1,
        content: i === 2500 ? "Ölçümlerin güvenilirliği ve direncin ölçümü" : "Geometri",
      })),
    });
    expect(
      (await retrieveSelectedNotebookChunks({ notebookId, query: "olcumler", topK: 1 }))[0]
        ?.pageNumber,
    ).toBe(2501);
  } finally {
    await db.user.delete({ where: { id: u.id } });
  }
});
