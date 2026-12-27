// @vitest-environment node
import { it, expect } from "vitest";
import { inquiry } from "@/server/ai/inquiry";
import { quantities } from "@/server/ai/quantities";
import { missing } from "@/server/ai/evidence";
import { practice, buildPractice, gradePractice } from "@/features/notebook-studio/practice";
import { addPastedSourceForUser } from "@/features/notebook-studio/service";
import { db } from "@/server/db";
import { locate } from "@/features/notebook-studio/anchors";
const chunk = (content: string, i = 1) => ({
  content,
  sourceTitle: "Ders " + i,
  sourceId: "s" + i,
  pageNumber: 2,
  chunkId: "c" + i,
  refIndex: i,
});
it.each([
  ["Eğitmenin telefon numarası nedir?", "Eğitmenin telefon numarası 000 000 00 00.", "000 000"],
  ["45 puan alanın soyadı nedir?", "45 puan alanın soyadı Demir.", "Demir"],
  ["Eğitmenin doğum yılı nedir?", "Eğitmenin doğum yılı 1981.", "1981"],
])("Alan varsa kanıt, yoksa çekimserlik · %s", (q, s, w) => {
  expect(inquiry([chunk(s)], q)?.answerMarkdown).toContain(w);
  expect(inquiry([chunk("Eğitmen\nNedir?\nDers veren kişidir. 45 puan yeterlidir.")], q)).toEqual(
    missing,
  );
});
it("Kapsanmayan kodu ayırır", () => {
  const r = inquiry(
    [chunk("Durumlar\n404 Not Found → Kayıt bulunamadı.")],
    "HTTP 404 ve 409 farkı nedir?",
  );
  expect(r?.answerMarkdown).toContain("409 için yeterli kanıt");
  expect(r?.usedCitationIndices).toEqual([1]);
});
it("Terimin alt başlığını bağımsız ikinci kavram saymaz", () => {
  const r = inquiry(
    [
      chunk("Akım\nNedir?\nİletken üzerinden geçen yük."),
      chunk("Doğru Akım\nNedir?\nYönü değişmeyen akımdır.", 2),
    ],
    "Doğru Akım nedir?",
  );
  expect(r?.usedCitationIndices).toEqual([2]);
});
it("İki belgede kavramın iki tanımını da tutar", () => {
  const a = chunk("Enerji\nNedir?\nBir sistemin iş yapma yeteneği."),
    b = chunk("Enerji\nNedir?\nİş yapabilme kapasitesidir.", 2);
  expect(inquiry([a, b], "İki kaynakta Enerji nedir?")?.usedCitationIndices).toEqual([1, 2]);
  expect(inquiry([b], "İki kaynakta Enerji nedir?")?.usedCitationIndices).not.toContain(1);
});
const cases = [
  ["1,5", "2,5", "ortalama", "2"],
  ["−3", "1", "ortalama", "-1"],
  ["0", "0", "ortalama", "0"],
  ["3", "4", "ortalama", "3,5"],
  ["2", "8", "ranj", "6"],
  ["−3", "−4", "ranj", "1"],
  ["1,25", "1,25", "ranj", "0"],
  ["0", "−2,5", "ranj", "2,5"],
  ["5", "8", "fark", "3"],
  ["10", "3", "fark", "7"],
  ["−6", "2", "fark", "8"],
  ["0", "0", "fark", "0"],
  ["1,25", "2,75", "toplam", "4"],
  ["−3", "−5", "toplam", "-8"],
  ["9", "0", "toplam", "9"],
  ["0.5", "1.75", "toplam", "2,25"],
];
it.each(cases)("Sütun ve birim • %s %s %s", (a, b, op, result) => {
  const answer = quantities(
    [chunk("Kent | Sıcaklık (°C) | Gün\nKıyı | " + a + " | 100\nYayla | " + b + " | 300")],
    "Tabloda sıcaklık için " + op + " kaç?",
  );
  expect(answer?.answerMarkdown).toContain("= " + result + " °C [1]");
  expect(answer?.usedCitationIndices).toEqual([1]);
});
it.each([
  ["60", "-2"],
  ["70", "0"],
  ["80", "+2"],
  ["72,5", "+0,5"],
])("Z puanı %s", (x, v) => {
  expect(
    quantities([chunk("Z puanı\nOrtalama = 70\nStandart sapma = 5")], x + " puan için Z puanı kaç?")
      ?.answerMarkdown,
  ).toContain("= " + v + " [1]");
});
it("Standart sapma sıfırken veya eksikken bölmez", () => {
  expect(
    quantities([chunk("Z puanı\nOrtalama = 70\nStandart sapma = 0")], "80 puan için Z puanı kaç?")
      ?.answerMarkdown,
  ).toContain("pozitif");
  expect(quantities([chunk("Z puanı\nOrtalama = 70")], "80 puan için Z puanı kaç?")).toEqual(
    missing,
  );
});
it("Birden çok eşleşme ve yabancı alıntı vurgulanmaz", () => {
  const box = { text: "Tekrarlanan", x: 0, y: 0, w: 1, h: 1 };
  expect(locate([box, box], box.text, box.text)).toEqual([]);
  expect(locate([box], "başka metin", box.text)).toEqual([]);
  expect(locate([box], box.text, box.text)).toHaveLength(1);
});
const text =
  "Fotosentez\nNedir?\nBitkilerin ışık enerjisini kimyasal enerjiye dönüştürdüğü süreçtir.\nÖrnek\nYaprağın güneş ışığından yararlanması.";
it("Gerçek boşluk, kısmi puan ve Türkçe yazım", () => {
  const plan = buildPractice(chunk(text), text, "auto", ["ışık"])!;
  expect(plan.level).toBe("basic");
  expect(plan.tasks[0]!.prompt).toContain("_____");
  const multi = plan.tasks[1]!;
  expect(gradePractice(multi, [multi.answers[0]!])).toBe(0.5);
  expect(gradePractice(multi, multi.choices!)).toBeLessThan(1);
  expect(gradePractice(plan.tasks[2]!, ["FOTOSENTEZ"])).toBe(1);
});
it("Oturuma devam, çift gönderim, kişisel kart ve kaynağı kaldırma", async () => {
  const actor = {
    ...(await db.user.create({
      data: { name: "Pilot", email: crypto.randomUUID() + "@example.test", passwordHash: "x" },
    })),
    role: "STUDENT" as const,
  };
  const { id: notebookId } = await db.notebook.create({
    data: { ownerId: actor.id, title: "Deneme" },
  });
  await addPastedSourceForUser(
    { notebookId, sourceType: "TEXT", title: "Fen dersi", content: text },
    actor,
  );
  const row = await db.sourceChunk.findFirstOrThrow({
    where: { notebookId },
    include: { source: true },
  });
  const base = {
    quote: row.content,
    version: row.source.contentHash,
    chunkId: row.id,
    level: "exam",
  };
  const send = (command: string, revision = 0, answers?: string[]) =>
    practice({ ...base, command, revision, answers }, actor);
  let r = await send("start");
  for (let i = 0; i < 3; i++) {
    const prev = r.revision;
    r = await send("answer", prev, [r.task?.choices?.[0] ?? "yanlış"]);
    expect((await send("start")).scores).toEqual(r.scores);
    await expect(send("answer", prev, ["test"])).rejects.toMatchObject({ statusCode: 409 });
    r = await send("next", r.revision);
  }
  const done = await send("card", r.revision);
  await expect(send("card", r.revision)).rejects.toMatchObject({ statusCode: 409 });
  expect((await send("card", done.revision)).setId).toBe(done.setId);
  expect(await db.flashcard.count({ where: { setId: done.setId! } })).toBe(1);
  await expect(
    practice({ ...base, command: "start", quote: "Metinde olmayan tanım" }, actor),
  ).rejects.toMatchObject({ statusCode: 409 });
  await db.notebookSource.update({ where: { id: row.sourceId }, data: { isSelected: false } });
  await expect(send("start")).rejects.toMatchObject({ statusCode: 409 });
});
it("PDF metin katmanında ayraçsız sütunlar", () => {
  expect(
    quantities(
      [chunk("Şehir Sıcaklık (°C) Gün\nAnkara 18 90\nBolu 10 100")],
      "Tabloda sıcaklık farkı nedir?",
    )?.answerMarkdown,
  ).toContain("= 8 °C");
});
it("Aynı sayfadaki kodları anlamsal seçeneklere dönüştürür", () => {
  const s =
    "Durumlar\n410 Gone → Kaynak kalıcı olarak silinmiş.\n404 Not Found → İstenen sayfa bulunamadı.";
  const plan = buildPractice(chunk(s), s.split("\n")[2]!, "exam", [])!;
  expect(plan.tasks[1]!.answers).toEqual(["Not Found", "İstenen sayfa bulunamadı."]);
  expect(plan.tasks[1]!.choices).toContain("Gone");
  expect(gradePractice(plan.tasks[2]!, ["not found"])).toEqual(1);
});
