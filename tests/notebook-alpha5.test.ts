// @vitest-environment node
import { it, expect, afterEach } from "vitest";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  addPastedSourceForUser,
  askNotebookQuestionForUser as ask,
  uploadFileSourceToNotebook,
  getNotebookWorkspaceData,
  toggleMessageSavedNoteForUser,
} from "@/features/notebook-studio/service";
import { generateStudioArtifactForUser } from "@/features/notebook-studio/studio-service";
import { conversationContext } from "@/features/notebook-studio/memory";
import { podcast } from "@/features/notebook-studio/audio";
import { tables, analyzeNotebook } from "@/features/notebook-studio/analysis";
import { lesson } from "@/features/notebook-studio/lesson";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
const ids: string[] = [];
async function actor() {
  const row = await db.user.create({
    data: { name: "Ders", email: crypto.randomUUID() + "@lorn.test", passwordHash: "mock" },
  });
  ids.push(row.id);
  return { ...row, role: "STUDENT" as const };
}
afterEach(async () => {
  await db.user.deleteMany({ where: { id: { in: ids.splice(0) } } });
});
async function setup() {
  const a = await actor(),
    b = await actor();
  const { id: notebookId } = await createNotebookForUser(
    { title: "İklim", description: "", folderId: null },
    a,
  );
  const add = (title: string, content: string) =>
    addPastedSourceForUser({ notebookId, title, content, sourceType: "TEXT" }, a);
  const { id: left } = await add(
    "Batı",
    "Güneş İstasyonu 2001 yılında kuruldu. Ortalama sıcaklık 17 derece olarak ölçüldü.",
  );
  const { id: right } = await add(
    "Doğu",
    "Ortalama sıcaklık 22 derece olarak ölçüldü. Nem artışı çiçeklenmeyi hızlandırdı.",
  );
  return { a, b, notebookId, left, right, add };
}
it("Konu önceki soruya bağlanır. Yeni konu, kalıcı hafıza ve kaynak seçimi sınırları korunur", async () => {
  const { a, notebookId, left } = await setup();
  await ask({ notebookId, question: "Güneş İstasyonu nedir?" }, a);
  const follow = "Peki hangi yıl kuruldu?";
  const ctx = () => conversationContext(notebookId, a.id, follow, false);
  expect((await ctx()).subject).toBe("Güneş İstasyonu");
  const result = await ask({ notebookId, question: follow }, a);
  expect(result.message.content).toContain("2001");
  expect(result.message.citations[0]?.sourceId).toBe(left);
  expect((await conversationContext(notebookId, a.id, follow, true)).subject).toBeNull();
  expect((await conversationContext(notebookId, a.id, "Dünya nedir?", false)).subject).toBeNull();
  await db.notebookSource.update({ where: { id: left }, data: { isSelected: false } });
  expect((await ctx()).subject).toBeNull();
  await db.notebookSource.update({ where: { id: left }, data: { isSelected: true } });
  await db.notebookMessage.updateMany({ where: { notebookId }, data: { createdAt: new Date(1) } });
  expect((await ctx()).subject).toBe("Güneş İstasyonu");
}, 90000);
it("Açık defterde iki kullanıcının bağlamı, mesajları ve kayıtlı notları ayrıdır", async () => {
  const { a, b, notebookId } = await setup();
  await db.notebook.update({ where: { id: notebookId }, data: { visibility: "PUBLIC" } });
  const answer = await ask({ notebookId, question: "Güneş İstasyonu nedir?" }, b);
  expect((await getNotebookWorkspaceData(notebookId, b)).messages).toHaveLength(2);
  for (const actor of [a, null])
    expect((await getNotebookWorkspaceData(notebookId, actor)).messages).toEqual([]);
  expect((await conversationContext(notebookId, a.id, "Peki ne zaman?", false)).subject).toBeNull();
  await expect(
    toggleMessageSavedNoteForUser(
      { notebookId, messageId: answer.message.id, isSavedNote: true },
      a,
    ),
  ).rejects.toMatchObject({ statusCode: 404 });
}, 90000);
it("İki kaynağın farkı, ilgili cümleler ve yetki denetimi", async () => {
  const { a, b, notebookId, left, right } = await setup();
  const input = { notebookId, left, right, topic: "sıcaklık" };
  const res = await analyzeNotebook(input, a);
  expect(res.kind).toBe("compare");
  if (res.kind === "compare") {
    expect(res.common).toContain("sıcaklık");
    expect(res.diffs[0]).toContain("+5 derece");
    expect(res.sources[0]?.excerpt).toContain("17 derece");
  }
  await expect(analyzeNotebook(input, b)).rejects.toMatchObject({ statusCode: 403 });
  await expect(analyzeNotebook({ ...input, right: left }, a)).rejects.toMatchObject({
    statusCode: 400,
  });
  await db.notebookSource.update({ where: { id: right }, data: { isSelected: false } });
  await expect(analyzeNotebook(input, a)).rejects.toMatchObject({ statusCode: 404 });
});
it("Tablo ondalık, işaret, yüzde puan ve bozuk veri", () => {
  const t = tables("Ay;Oran;Ölçüm\nOcak;12%;-3,5\nŞubat;18%;2,5");
  expect(t?.metrics[0]).toMatchObject({ delta: 6, unit: "%", highest: "Şubat" });
  expect(t?.metrics[1]).toMatchObject({ min: -3.5, max: 2.5, delta: 6 });
  expect(tables("a,b\nc,d\ne,f")).toBeNull();
  expect(tables("Ay;oran\nOcak;23%\nŞubat;5")).toBeNull();
});
it("Markdown tablosunun kaynak sayfası ve min/max değerleri", async () => {
  const { a, notebookId, add } = await setup();
  const t = await add("Tablo", "| Ay | Verim |\n|---|---|\n| Mart | 55 |\n| Nisan | 33 |");
  const data = await analyzeNotebook({ notebookId, left: t.id }, a);
  expect(data).toMatchObject({
    kind: "data",
    page: 1,
    table: { metrics: [{ max: 55, min: 33, delta: -22 }] },
  });
});
it("PDF piksellerinden sütunları ölçer", async () => {
  const { a, notebookId } = await setup();
  const file = await uploadFileSourceToNotebook(
    {
      notebookId,
      originalFilename: "sutun.pdf",
      mimeType: "application/pdf",
      buffer: await readFile("tests/fixtures/columns.pdf"),
    },
    a,
  );
  const data = await analyzeNotebook({ notebookId, left: file.id }, a);
  expect(data).toMatchObject({ kind: "data", columns: [25, 50, 100], page: 1 });
});
it("İki sesli podcast, MP3 imzası, başka kullanıcı ve eski sürüm", async () => {
  const { a, b, notebookId, left } = await setup();
  const { artifact } = await generateStudioArtifactForUser(
    { notebookId, artifactType: "AUDIO_OVERVIEW" },
    a,
  );
  await expect(podcast(artifact.id, b)).rejects.toMatchObject({ statusCode: 404 });
  const buf = await podcast(artifact.id, a);
  expect(buf.subarray(0, 3).toString()).toBe("ID3");
  expect(buf.length).toBeGreaterThan(20000);
  await db.notebookSource.update({ where: { id: left }, data: { isSelected: false } });
  await expect(podcast(artifact.id, a)).rejects.toMatchObject({ statusCode: 409 });
}, 30000);
it("Öğretmen ilgili yanlışa öncelik verir, kullanıcının düzeyini korur", () => {
  const text = "Alüminyum 660 derecede erir.";
  expect(lesson(text, "auto", ["Alüminyum"])).toMatchObject({
    answer: "Alüminyum",
    selected: "basic",
  });
  expect(lesson(text, "auto", ["Başka konu"])).toMatchObject({
    answer: "660",
    selected: "exam",
    quiz: "Alüminyum ____ derecede erir.",
  });
  expect(lesson(text, "advanced", ["Alüminyum"]).selected).toBe("advanced");
});
it("Kullanıcı değiştirilince eski notlar ve anahtar kelimeler görünmez", async () => {
  const { a, b, notebookId } = await setup();
  await db.notebook.update({ where: { id: notebookId }, data: { visibility: "PUBLIC" } });
  await db.notebookMessage.create({
    data: { notebookId, role: "USER", content: "Önceki sürümden soru" },
  });
  expect((await getNotebookWorkspaceData(notebookId, a)).messages).toHaveLength(1);
  expect((await getNotebookWorkspaceData(notebookId, b)).messages).toHaveLength(0);
  await db.notebookMessage.create({
    data: {
      notebookId,
      actorId: b.id,
      topic: "Yağmur",
      role: "USER",
      content: "Yağmur ne zaman yağar?",
    },
  });
  await db.user.delete({ where: { id: b.id } });
  expect(await db.notebookMessage.count({ where: { actorId: b.id } })).toBe(0);
});
it("Ortak konu olmayan belgelerde ölçüler çıkarılmaz", async () => {
  const { a, notebookId, left, add } = await setup();
  const right = await add(
    "Yabancı konu",
    "Dörtgenin iç açılarından biri 64 derece olarak bulundu.",
  );
  const r = await analyzeNotebook({ notebookId, left, right: right.id, topic: "sıcaklık" }, a);
  if (r.kind !== "compare") throw Error();
  expect(r.diffs).toEqual([]);
  expect(r.sources[1]?.excerpt).toBe("");
});
it("Aynı dosyada benzer isimli konularda takip sorusu kaynaklı yanıt verir", async () => {
  const { a, notebookId, add } = await setup();
  const library = await add(
    "Kütüphaneler",
    "Nil Kütüphanesi Ankara kentinde 1994 yılında açıldı. Gün Kütüphanesi İzmir kentinde 2011 yılında açıldı.",
  );
  await ask({ notebookId, question: "Nil Kütüphanesi nerede açıldı?" }, a);
  const res = await ask({ notebookId, question: "Peki hangi yıl açıldı?" }, a);
  expect(res.subject).toBe("Nil Kütüphanesi");
  expect(res.message.content).toContain("1994");
  expect(res.message.content).not.toContain("2011");
  expect(res.message.citations[0]?.sourceId).toBe(library.id);
}, 90000);

import { notebookTopics } from "@/features/notebook-studio/memory";
it.each(["bar", "offset", "line", "pie", "broken"])(
  "Alfa 6 · PDF ölçümü %s",
  async (kind) => {
    const { a, notebookId } = await setup();
    const file = await uploadFileSourceToNotebook(
      {
        notebookId,
        originalFilename: kind + ".pdf",
        mimeType: "application/pdf",
        buffer: await readFile("tests/fixtures/" + kind + ".pdf"),
      },
      a,
    );
    const data = await analyzeNotebook({ notebookId, left: file.id }, a);
    expect(data).toMatchObject({ kind: "data", page: 1, graphError: false });
    if (data.kind !== "data") throw Error();
    if (kind === "broken") {
      expect(data.graph).toBeNull();
      return;
    }
    const g = data.graph!;
    expect(g.kind).toBe(kind === "offset" ? "bar" : kind);
    if (kind === "bar") expect(g.exact).toBe(true);
    if (kind === "offset") expect(g.axis).toEqual([100, 180]);
    if (kind === "pie") expect(g.exact).toBe(false);
    const expected =
      kind === "pie" ? [50, 30, 20] : kind === "offset" ? [120, 160, 140, 170] : [20, 60, 40, 70];
    expect(g.points).toHaveLength(expected.length);
    g.points.forEach((p, i) => expect(Math.abs(p.value - expected[i]!)).toBeLessThan(0.5));
  },
  30000,
);
it("Alfa 6 · eski konular, seçim, yetki ve unutma", async () => {
  const { a, b, notebookId, left } = await setup();
  await db.notebook.update({ where: { id: notebookId }, data: { visibility: "PUBLIC" } });
  const context = (q: string, id?: string) => conversationContext(notebookId, a.id, q, false, id);
  const { contextKey } = await context("ilk konu");
  await db.notebookMessage.createMany({
    data: Array.from({ length: 16 }, (_, i) => ({
      actorId: i === 15 ? b.id : a.id,
      notebookId,
      role: "USER" as const,
      contextKey,
      createdAt: new Date(1000 * i),
      topic: "Ders " + Math.min(i, 13),
      content: "Soru " + i,
    })),
  });
  const topics = await notebookTopics(notebookId, a);
  expect(topics).toHaveLength(12);
  expect((await context("İlk konu nedir?")).subject).toBe("Ders 2");
  expect((await context("Önceki konu nedir?")).subject).toBe("Ders 12");
  expect((await context("Devam et", topics[5]!.id)).subject).toBe("Ders 8");
  await expect(
    context("Devam et", (await notebookTopics(notebookId, b))[0]!.id),
  ).rejects.toMatchObject({ statusCode: 409 });
  await db.notebookSource.update({ where: { id: left }, data: { isSelected: false } });
  await expect(context("Devam et", topics[5]!.id)).rejects.toMatchObject({ statusCode: 409 });
  await notebookTopics(notebookId, a, true);
  await db.notebookSource.update({ where: { id: left }, data: { isSelected: true } });
  expect(await notebookTopics(notebookId, a)).toEqual([]);
  expect(await notebookTopics(notebookId, b)).toHaveLength(1);
  expect(await db.notebookMessage.count({ where: { notebookId } })).toBe(16);
});
// Match scripts/narrate.py. The optional voice is not distributed in Git.
const appRoot = process.env.LORN_APP_ROOT ?? process.cwd();
const localVoices = join(appRoot, "storage", "voices");
const voiceDir =
  !existsSync(localVoices) && process.env.LORN_STORAGE_ROOT
    ? join(process.env.LORN_STORAGE_ROOT, "voices")
    : localVoices;
const hasPiperModel = existsSync(join(voiceDir, "tr_TR-dfki-medium.onnx"));
const piperCase = hasPiperModel ? "Piper MP3 ve erişim" : "Piper modeli yokken uyarı ve erişim";
it(`Alfa 6 · ${piperCase}`, async () => {
  const { a, b, notebookId } = await setup();
  const { artifact } = await generateStudioArtifactForUser(
    { notebookId, artifactType: "AUDIO_OVERVIEW" },
    a,
  );
  await expect(podcast(artifact.id, b, undefined, "piper")).rejects.toMatchObject({
    statusCode: 404,
  });
  if (!hasPiperModel) {
    expect(existsSync(join(appRoot, "scripts", "narrate.py"))).toBe(true);
    await expect(podcast(artifact.id, a, undefined, "piper")).rejects.toMatchObject({
      statusCode: 503,
      code: "VOICE",
      message: expect.stringContaining("klasik"),
    });
    return;
  }
  const buf = await podcast(artifact.id, a, undefined, "piper");
  expect(buf.subarray(0, 3).toString()).toBe("ID3");
  expect(buf.length).toBeGreaterThan(20000);
}, 60000);
