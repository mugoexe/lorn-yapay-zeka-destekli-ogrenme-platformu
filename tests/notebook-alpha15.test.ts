// @vitest-environment node
import { it, expect } from "vitest";
import { db } from "@/server/db";
import { runTools } from "@/server/ai/agent";
import { verified, compatible } from "@/server/ai/request";
import { inquiry } from "@/server/ai/inquiry";
import { quantities } from "@/server/ai/quantities";
import { missing } from "@/server/ai/evidence";
import { tables } from "@/features/notebook-studio/analysis";
import { generateStudioArtifactForUser } from "@/features/notebook-studio/studio-service";
import { addPastedSourceForUser } from "@/features/notebook-studio/service";
import { updateAttempt, type Command } from "@/features/notebook-studio/attempt";
import { dueIndices, recordResult } from "@/features/notebook-studio/mixed";
import { attemptSchema } from "@/server/ai/schemas/studio";
import { practice } from "@/features/notebook-studio/practice";
const doc = (content: string, i = 1) => ({
  refIndex: i,
  chunkId: "foo" + i,
  sourceTitle: "Belge " + i,
  sourceId: "s" + i,
  pageNumber: i,
  content,
});
const grid = "Yer | Sıcaklık (°C) | Nem (%)\nTrabzon | -3 | 30\nVan | 2 | 60\nSinop | 5 | 31";
const filter = "Sıcaklığı sıfırın üzerinde olan şehirlerin ortalama nemi kaç?";
it("Model aracı seçer, argümanları kaynaktan doğrular, geçersiz komutta güvenli dönüş yapar", async () => {
  const cfg = {
    provider: "OLLAMA" as const,
    usesSystemQuota: false,
    baseUrl: null,
    modelLabel: "test",
    apiKey: null,
  };
  for (const [plan, planner] of [
    ['{"tools":["calculate"],"queries":["Nem 999"]}', "model"],
    ['{"tools":["write"],"queries":[]}', "fallback"],
    ["invalid", "fallback"],
  ]) {
    const result = await runTools([doc(grid)], filter, cfg, async () => plan!);
    expect(result.trace.planner).toBe(planner);
    expect(result.decision?.answerMarkdown).toMatch(/45,5/);
    expect(result.decision?.answerMarkdown).not.toMatch(/Trabzon|999/);
  }
});
it("Analiz ve hesaplamada ortak birim, ondalık eşik ve hücre değerleri", () => {
  expect(tables(grid)?.metrics[0]).toMatchObject({ unit: "°C", values: [-3, 2, 5] });
  expect(
    quantities([doc(grid)], filter.replace("sıfırın", "2,5 değerinin").replace(" değerinin", ""))
      ?.answerMarkdown,
  ).toContain("31 %");
});
it.each([
  ["Yıl | Tutar (TL) | Adet (adet)\nYaz | 40 | 0\nKış | 50 | 5", "Yaz için adet başına tutar ne?"],
  [grid.replace("Van", "Sinop"), filter],
  [grid.replace("60", ""), filter],
  [grid, "Nem ortalaması sadece Edirne için kaç?"],
  [grid, "Sıcaklığı 10 saatten kısa olanların ortalama nemi ne?"],
  [grid, "Sıcaklığı en az 5 olan şehirlerin nem ortalaması kaç?"],
  ["A | Bozuk (kg) | Parça (adet)\nB | 2 | 6\nC | 3 | 8", "Bozuk parça oranı en yüksek hangisi?"],
])("Belirsiz veya tutarsız ölçü · %s", (body, q) =>
  expect(quantities([doc(body)], q)).toEqual(missing),
);
it.each([
  ["Son tren kaçta?", "İlk tren 08.40'ta kalkar."],
  ["7 Kasım sabahı yağış var mı?", "17 Kasım sabahı yağış var."],
  ["Aylık abonman kaç TL?", "Günlük bilet 8 TL."],
])("Yakın kaydı doğru sanmaz · %s", (q, body) => {
  expect(compatible(q, body)).toBe(false);
  expect(
    verified(q, { answerMarkdown: body + " [1]", usedCitationIndices: [1] }, [doc(body)]),
  ).toBe(false);
});
it("Yanlış atıf veya eksik sayıda bileşen", () => {
  expect(
    verified("Üç bileşeni say", { answerMarkdown: "A ve B [1]", usedCitationIndices: [1] }, [
      doc("A ve B"),
    ]),
  ).toBe(false);
  expect(
    verified("Renk?", { answerMarkdown: "Mavi [3]", usedCitationIndices: [1] }, [doc("Mavi")]),
  ).toBe(false);
});
it("Dosya adına bağlı kalmadan üçüncü duyuruyu ayırır, iki sırada da koşulu sınar", () => {
  const events = [
    doc("Kış fuarının açılış tarihi 8 Mart olarak belirlendi."),
    doc("Kış fuarının açılış tarihi 9 Mart olarak duyuruldu.", 2),
    doc("Bahar sergisinin açılış tarihi 11 Mart olarak belirlendi.", 3),
  ];
  const rain = [
    doc("Yaya köprüsü sisli günlerde kapatılır."),
    doc("9 Mart sabahı sis gözlendi.", 2),
    doc("3 Mart sabahı kar gözlendi.", 3),
  ];
  for (const reverse of [false, true]) {
    if (reverse) {
      events.reverse();
      rain.reverse();
    }
    const r = inquiry(events, "Kış fuarının açılış tarihleri tutarlı mı?");
    expect(r?.answerMarkdown).toContain("Çelişki");
    expect(r?.usedCitationIndices.sort()).toEqual([1, 2]);
    const x = inquiry(rain, "9 Mart sabahı yaya köprüsünün kapatılması beklenir mi?");
    expect(x?.answerMarkdown).toContain("Çıkarım");
    expect(x?.usedCitationIndices.sort()).toEqual([1, 2]);
  }
});
it("Eski sınavı okur, ilk puanı ve ertesi gün pekiştirmeyi ayrı tutar", () => {
  const a = attemptSchema.parse({ revision: 1, order: [0], position: 0, answers: {} });
  recordResult(a, 0, 0, "Isı", "Birim", "Kelvin", 1000);
  recordResult(a, 0, 1, "Isı", "Birim", "Kelvin", 2000);
  expect(dueIndices(a, 2000)).toEqual([]);
  expect(dueIndices(a, 86401000)).toEqual([0]);
  recordResult(a, 0, 1, "Isı", "Birim", "Derece", 86402000);
  expect(a.history?.[0]).toMatchObject({ first: 0, tries: 3, repeated: 1, retained: 1, due: null });
});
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
it("Karma sınavı sürdürür, yanıtı sunucuda puanlar, yanlış tekrarı ve sahipliği doğrular", async () => {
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

  let revision = 0;
  const send = async (command: Command) => {
    const result = await updateAttempt({ id: artifact.id, command, revision }, actor);
    revision = result.state.revision;
    return result;
  };

  const state = (await send({ kind: "mixed" })).state;
  expect(state.version).toBe(2);
  expect(new Set(Object.values(state.tasks!).map((t) => t.kind)).size).toBe(3);
  await expect(send({ kind: "pick", choice: 0 })).rejects.toMatchObject({ statusCode: 400 });
  const hint = await send({ kind: "respond", input: ["emin değilim"] });
  expect(hint.state.responses).toEqual({});
  for (const j of state.order) {
    const task = state.tasks![j]!;
    const result = await send({ kind: "respond", input: j === 0 ? ["yanlış"] : task.answers });
    expect(result.state.responses![j]!.score).toBe(Number(j !== 0));
    if (j === 0) {
      expect((await send({ kind: "read" })).state.responses![0]?.input).toEqual(["yanlış"]);
      await expect(
        updateAttempt(
          { id: artifact.id, revision: 1, command: { kind: "respond", input: ["deneme"] } },
          actor,
        ),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect((await send({ kind: "review" })).setId).toBe((await send({ kind: "review" })).setId);
      expect(await db.flashcard.count({ where: { studySet: { ownerId: actor.id } } })).toBe(1);
    }
    await send({ kind: "next" });
  }
  const retry = (await send({ kind: "wrong" })).state;
  expect(retry.order).toEqual([0]);
  expect(retry.tasks![0]!.kind).not.toEqual(state.tasks![0]!.kind);
  await expect(
    updateAttempt({ id: artifact.id, revision, command: { kind: "read" } }, await user()),
  ).rejects.toMatchObject({ statusCode: 404 });
  await db.notebookSource.updateMany({ where: { notebookId }, data: { isSelected: false } });
  await expect(send({ kind: "respond", input: ["A"] })).rejects.toMatchObject({ statusCode: 409 });
});
it("Eğitmen düzeltmelerini yalnız sahip görür", async () => {
  const make = async (role: "STUDENT" | "INSTRUCTOR") => ({
    ...(await db.user.create({
      data: { email: crypto.randomUUID() + "@example.test", name: "Ders", passwordHash: "x", role },
    })),
    role,
  });
  const owner = await make("INSTRUCTOR"),
    student = await make("STUDENT");
  const { id: notebookId } = await db.notebook.create({
    data: { ownerId: owner.id, title: "Ders", visibility: "PUBLIC" },
  });
  const text =
    "Fotosentez\nNedir?\nBitkilerin ışık enerjisini kimyasal enerjiye dönüştürme işlemidir.\nÖrnek\nYaprak güneş ışığından besin üretir.";
  await addPastedSourceForUser(
    { notebookId, sourceType: "TEXT", title: "Biyoloji", content: text },
    owner,
  );
  const row = await db.sourceChunk.findFirstOrThrow({
    where: { notebookId },
    include: { source: true },
  });
  const base = {
    version: row.source.contentHash,
    chunkId: row.id,
    quote: row.content,
    level: "exam",
  };
  const send = (command: string, revision = 0, answers?: string[]) =>
    practice({ ...base, command, revision, answers }, student);
  const key = { ...base, command: "rubric", aliases: ["Işıl bireşim"] };
  expect((await practice({ ...base, command: "start" }, owner)).rubric?.answer).toBe("Fotosentez");
  await practice(key, owner);

  expect((await send("start")).rubric).toBeUndefined();
  await expect(practice(key, student)).rejects.toMatchObject({ statusCode: 403 });

  const edited = await practice({ ...key, revision: 1, aliases: ["Yeni karşılık"] }, owner);
  expect(edited.rubric?.history[1]?.previous).toEqual(["Işıl bireşim"]);
  expect((await send("start")).rubric).toBeUndefined();
});
it("Eksik satırı, eksik tarifeyi ve karşılaştırma filtresini ayırır", () => {
  const grid = doc("İstasyon | Sıcaklık (°C)\nBursa | 2\nKütahya | -1");
  expect(
    quantities([grid], "Sıfırın üzerindeki istasyonlarda ortalama sıcaklık nedir?")?.answerMarkdown,
  ).toContain("= 2 °C");
  expect(quantities([grid], "Bolu istasyonunda sıcaklık toplamı nedir?")).toEqual(missing);
  expect(compatible("Çocuk bileti kaç TL?", "Tam bilet 8 TL, öğrenci bileti 6 TL.")).toBe(false);
});
