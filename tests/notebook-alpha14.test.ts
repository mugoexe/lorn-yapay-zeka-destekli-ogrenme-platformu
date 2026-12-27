// @vitest-environment node
import { it, expect } from "vitest";
import { db } from "@/server/db";
import { inquiry } from "@/server/ai/inquiry";
import { missing, completeResponse } from "@/server/ai/evidence";
import { quantities } from "@/server/ai/quantities";
import { sentences } from "@/server/ai/passage";
import { practice } from "@/features/notebook-studio/practice";
import { reviewTip, scoreAnswer, unclear } from "@/features/notebook-studio/feedback";
import { listNotebookStudioArtifacts } from "@/features/notebook-studio/studio-service";
import { addPastedSourceForUser } from "@/features/notebook-studio/service";
import { verifyCard } from "@/features/notebook-studio/card-policy";

const page = (content: string, sourceTitle = "Kıyı", refIndex = 1) => ({
  content,
  sourceTitle,
  sourceId: sourceTitle,
  refIndex,
  pageNumber: 1,
  chunkId: "c" + refIndex,
});
it("Satır sonlarını birleştirir ve altbilgiyi ayırır", () => {
  expect(
    sentences(
      page("Duyuru\nMüdürün adı\nAyşe’dir. Servis yağışlı\ngünlerde kalkmaz.\nOkul / Bölüm 1 / 4"),
    ),
  ).toEqual(["Duyuru", "Müdürün adı Ayşe’dir.", "Servis yağışlı günlerde kalkmaz."]);
});
it("Kuralın istisnası hem alıntıda hem model denetiminde korunur", () => {
  const r = inquiry(
    [page("Paketler\nKargo teslimi ücretsizdir. Pazar günü ücretsiz teslim uygulanmaz.")],
    "Pazar günü ücretsiz teslim yapılır mı?",
  )!;
  expect(r.answerMarkdown).toContain("uygulanmaz");
  expect(
    completeResponse(
      { ...r, answerMarkdown: "Kargo teslimi ücretsizdir. [1]" },
      r,
      "Pazar günü ücretsiz teslim yapılır mı?",
    ),
  ).toBe(false);
});
it("Bulunamayan ikinci görev belirtilir", () => {
  const r = inquiry(
    [page("Tutanak\nRaporu başkan imzalar.")],
    "Raporu kim imzalar ve kasayı kim kilitler?",
  );
  expect(r?.answerMarkdown).toMatch(/başkan.*\nDoğrulanamayan bölüm · kasayi/);
});
it("Belge sırası çelişkiyi değiştirmez", () => {
  const a = page("Fuarın açılış tarihi 5 Mart olarak yazıldı."),
    b = page("Fuarın açılış tarihi 8 Mart olarak yazıldı.", "Kent", 2);
  for (const docs of [
    [a, b],
    [b, a],
  ]) {
    const r = inquiry(docs, "Kıyı ve Kent belgelerinde fuarın açılış tarihleri tutarlı mı?");
    expect(r?.answerMarkdown).toMatch(/Çelişki/);
    expect(r?.usedCitationIndices.sort()).toEqual([1, 2]);
  }
});
it("Koşul gerçekleşmemişse olumlu çıkarım yapmaz", () => {
  const r = inquiry(
    [
      page("Yaya köprüsü sisli günlerde kapatılır."),
      page("9 Mart sabahı sis gözlenmedi.", "Kent", 2),
    ],
    "Kent ve Kıyı belgelerine göre 9 Mart sabahı yaya köprüsünün kapatılması beklenir mi?",
  );
  expect(r?.answerMarkdown).not.toContain("Evet");
});
it("Aynı satırdan birim okur ve eşitleri korur", () => {
  const t = page("İl | Süre (dk) | Tutar (TL)\nBolu | 3 | 7\nKars | 3 | 8\nVan | 5 | 4");
  const r = quantities([t], "En düşük süre hangi ilde ve tutarı ne?")!;
  expect(r.answerMarkdown).toMatch(/Bolu.*7.*Kars.*8/);
  expect(r.answerMarkdown).not.toContain("Van");
});
it("Yüzde farkı ve göreli değişim ayrılır", () => {
  const table = page("Ay | Nem (%)\nMart | 40\nNisan | 70");
  expect(quantities([table], "Nem ranjı kaç yüzde puan?")?.answerMarkdown).toContain(
    "30 yüzde puan",
  );
  expect(quantities([table], "Mart ile Nisan nem yüzde değişimi?")?.answerMarkdown).toContain(
    "%75",
  );
});
it("Tabloların toplamı ve birim uyuşmazlığı", () => {
  const a = page("Kutu | Baskı (adet)\nA | 25\nB | 35");
  const b = page("Dizi | Baskı (adet)\nC | 60\nD | 40", "Kent", 2);
  const q = "Kıyı ve Kent baskı toplamlarını karşılaştır. Hangisi fazla?";
  expect(quantities([a, b], q)?.answerMarkdown).toContain("100 − 60 = 40 adet");
  expect(quantities([a, { ...b, content: b.content.replace("adet", "kg") }], q)).toEqual(missing);
});
it("Saat farkı ve saat devri", () => {
  for (const [a, b, d] of [
    ["06.20", "06.45", 25],
    ["09:50", "10:22", 32],
  ])
    expect(
      quantities(
        [page("Giriş saat " + a + "’de açılır. Tren saat " + b + "’de kalkar.")],
        "Giriş açıldıktan kaç dakika sonra tren kalkar?",
      )?.answerMarkdown,
    ).toContain(d + " dakika");
});
it("Notlar ve ağırlıklar aynı örnekte doğrulanır", () => {
  const text =
    "Vize sınavının %40 ve final sınavının %60 oranı alınır. Vize puanı 50, final puanı 70.";
  const q = "Vize 50 ve final 70 ise ağırlıklı ortalama kaçtır?";
  expect(quantities([page(text)], q)?.answerMarkdown).toContain("= 62");
  expect(quantities([page(text.replace("%40", "%20"))], q)).toEqual(missing);
  expect(quantities([page(text)], q.replace("70", "90"))).toEqual(missing);
});
it.each([
  ["Genel kural geçerli değildir.", "İstisna"],
  ["Toplamı hesapla.", "İşlem"],
  ["10 kg un", "Birim"],
  ["Bakteri tanımı", "Konu"],
])("Geribildirim · %s", (s, w) => expect(reviewTip(s, "a", "b").category).toBe(w));
it("Açık yanıt, kısmi yanıt ve fazladan seçim", () => {
  expect(unclear("emin değilim", "Atık")).toBe(true);
  expect(scoreAnswer(["bellek"], ["HAFIZA"], ["hafıza"])).toBe(1);
  expect(scoreAnswer(["a", "b"], ["a", "b", "c"])).toBe(0.5);
});
it("Anahtarı eğitmen kaydeder, öğrenci netleştirir ve farklı senaryoya geri döner", async () => {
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
  expect(await listNotebookStudioArtifacts(notebookId, owner)).toHaveLength(0);
  expect((await send("start")).rubric).toBeUndefined();
  await expect(practice(key, student)).rejects.toMatchObject({ statusCode: 403 });
  const partial = await send("answer", 0, ["Foto"]);
  expect(partial.hint).toBeTruthy();
  expect(partial.scores).toEqual([]);
  expect((await send("answer", partial.revision, ["ışıl bireşim"])).scores).toEqual([1]);
  const next = await send("next", 2);
  const miss = await send("answer", 3, [next.task!.choices![0]!]);
  expect(miss.follow?.prompt).not.toEqual(next.task?.prompt);
  expect(miss.follow?.answer).toBeUndefined();
  await send("check", 4, ["Fotosentez"]);
  expect((await send("start")).follow?.correct).toBe(true);
  await expect(send("check", 4, ["Fotosentez"])).rejects.toMatchObject({ statusCode: 409 });
  await db.notebookSource.update({ where: { id: row.sourceId }, data: { isSelected: false } });
  await expect(send("start")).rejects.toMatchObject({ statusCode: 409 });
});
it("Çelişen kaynaklardan kesin kart üretmez", async () => {
  const content = "Kamp başlangıç tarihi 18 Nisan olarak duyuruldu.";
  const tx = { sourceChunk: { findMany: async () => [{ content: content.replace("18", "22") }] } };
  await expect(
    verifyCard(tx as unknown as Parameters<typeof verifyCard>[0], "x", "Kamp", content, content),
  ).rejects.toMatchObject({ statusCode: 422 });
});
it("Örnekte tırnak kapatılmadan sonraki cümleyi çıkarmaz", async () => {
  const { coursePages } = await import("@/server/ai/course");
  const sample = page(
    "İnsan onayı\nNedir?\nİşlem öncesinde izin alınır.\nÖrnek\n“Mesaj gönderilecek.\nOnaylıyor musunuz?”\nNeden önemli?\nHataları azaltır.",
  );
  expect(coursePages([sample])[0]?.example).toBe("“Mesaj gönderilecek. Onaylıyor musunuz?”");
});
it("Önce sorusunda saat farkı ve özel durumda zorunluluk", () => {
  expect(
    quantities(
      [page("Depo saat 08.40’ta açılır. Kamyon saat 09.05’te gelir.")],
      "Kamyon gelmeden kaç dakika önce depo açılır?",
    )?.answerMarkdown,
  ).toContain("25 dakika");
  expect(
    inquiry(
      [page("Atölyede kask kullanımı zorunludur. Ziyaretlerde de bu kural geçerlidir.")],
      "Ziyarette atölyede kask olmadan çalışılır mı?",
    )?.answerMarkdown,
  ).toContain("Ziyaretlerde");
});
it("Model, listedeki yükümlülüğü tersine çeviremez", () => {
  const base = {
    answerMarkdown:
      "Raporun ilk sayfasında ad, grup, numara, öğretim ve deney adı yer almalıdır. Başka bilgi yazmayınız. [1]",
    usedCitationIndices: [1],
  };
  expect(
    completeResponse(
      { ...base, answerMarkdown: base.answerMarkdown.replace("almalıdır", "almamalıdır") },
      base,
      "Raporun ilk sayfasında hangi beş bilgi olmalı?",
    ),
  ).toBe(false);
  expect(completeResponse(base, base, "Raporun ilk sayfasında hangi beş bilgi olmalı?")).toBe(true);
});
