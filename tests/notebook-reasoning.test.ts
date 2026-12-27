import { it, expect } from "vitest";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  addPastedSourceForUser,
  askNotebookQuestionForUser,
} from "@/features/notebook-studio/service";
it.each([false, true])(
  "İki sürüm ve çelişkili ölçüm, ters sıra %s",
  async (reverse) => {
    const user = await db.user.create({
      data: {
        name: "Karşılaştırma",
        email: crypto.randomUUID() + "@example.test",
        passwordHash: "test",
      },
    });
    const actor = { ...user, role: "STUDENT" as const };
    const { id: notebookId } = await createNotebookForUser(
      { title: "Araştırma", description: "", folderId: null },
      actor,
    );
    const sources = [
      [
        "Taslak",
        "Ocak taslağında yaz okulu kontenjanı 30 kişi olarak belirlendi. Yaz okulu yüz yüze düzenlenecek.",
      ],
      [
        "Son karar",
        "Mart kararı Ocak taslağının yerini almıştır. Yaz okulu kontenjanı 24 kişiye düşürülmüştür. Yaz okulu yüz yüze düzenlenecek.",
      ],
      [
        "Birinci kayıt",
        "Kuzey istasyonunda 10 Mayıs günü saat 12.00’da hava sıcaklığı 18 derece olarak ölçüldü.",
      ],
      [
        "İkinci kayıt",
        "Kuzey istasyonunda 10 Mayıs günü saat 12.00’da hava sıcaklığı 23 derece olarak ölçüldü.",
      ],
    ] as const;
    for (const [title, content] of reverse ? [...sources].reverse() : sources)
      await addPastedSourceForUser({ notebookId, title, content, sourceType: "TEXT" }, actor);
    let i = 0;
    for (const question of [
      "Mart kararında yaz okulu kontenjanı kaç kişi?",
      "Yaz okulu kontenjanı Ocak taslağından Mart kararına kaç kişi azaldı?",
      "İki kayıt arasında Kuzey istasyonunun hava sıcaklığı konusunda çelişki var mı? Her iki değeri ve kaynaklarını belirt.",
      "Kuzey istasyonunda 10 Mayıs günü saat 12.00’da hava sıcaklığı kesin olarak kaç dereceydi?",
      "Kuzey istasyonunda nem oranı kaçtı?",
      "Yaz okulu hangi şehirde düzenlenecek?",
    ]) {
      const { message, model } = await askNotebookQuestionForUser(
        { notebookId, question, resetContext: true },
        actor,
      );
      const patterns = [
        /24 kişi/,
        /6 kişi/,
        /çelişiyor.*\n.*18 derece.*\n.*23 derece/i,
        /kesin değer belirlenemiyor/i,
        /bulunamadı/,
        /bulunamadı/,
      ];
      expect.soft(message.content).toMatch(patterns[i]!);
      expect.soft(message.citations.length).toBe([1, 2, 2, 2, 0, 0][i++]);
      console.log(
        JSON.stringify([
          question,
          model,
          message.content,
          message.citations.map((c) => c.sourceTitle),
        ]),
      );
    }
    await db.user.delete({ where: { id: user.id } });
  },
  180000,
);
import { measuredAnswer } from "@/server/ai/measurements";
import { focus, missing } from "@/server/ai/evidence";
function answer(q: string, ...facts: string[]) {
  const p = facts.map((content, i) => ({
    refIndex: i + 1,
    sourceId: String(i),
    sourceTitle: "Kaynak " + i,
    pageNumber: 1,
    chunkId: String(i),
    content,
  }));
  return measuredAnswer(focus(p, q), q);
}
it("30 farklı ölçüm, 30 eksik alan ve 20 çelişkide doğrudan kanıtı sınar", () => {
  const names = ["Batı", "Kuzey", "Güney", "Doğu", "Merkez", "Sahil"];
  const fields = [
    ["sıcaklığı", "derece"],
    ["kontenjanı", "kişi"],
    ["yüksekliği", "metre"],
    ["nüfusu", "kişi"],
    ["maliyeti", "lira"],
  ] as const;
  let i = 0;
  for (const n of names)
    for (const [field, unit] of fields) {
      i++;
      const q = n + " istasyonunun " + field + " kaç " + unit + "?";
      const first = n + " istasyonunun " + field + " " + i + " " + unit + " olarak kaydedildi.";
      const third = "Başka istasyonunun " + field + " 90 " + unit + " olarak kaydedildi.";
      expect.soft(answer(q, first, third)?.answerMarkdown).toContain(i + " " + unit);
      expect.soft(answer(q, "İstasyonda ölçüm yapıldı.", third)).toEqual(missing);
      if (i <= 20) {
        const second =
          n + " istasyonunun " + field + " " + (i + 2) + " " + unit + " olarak kaydedildi.";
        expect.soft(answer(q, second, first)?.usedCitationIndices).toHaveLength(2);
        expect.soft(answer(q, first, second)?.answerMarkdown).toContain("çelişiyor");
      }
    }
});
it("Farklı zaman ve birimlerde sahte çelişki göstermez", () => {
  const q = "Batı istasyonunun 10 Mart sıcaklığı kaç derece?";
  const a = "Batı istasyonunun 10 Mart sıcaklığı 8 derece olarak kaydedildi.";
  expect(
    answer(
      q,
      a,
      a.replace("10 Mart", "11 Mart").replace("8 derece", "5 derece"),
      a.replace("8 derece", "7 puan"),
    )?.usedCitationIndices,
  ).toEqual([1]);
});
