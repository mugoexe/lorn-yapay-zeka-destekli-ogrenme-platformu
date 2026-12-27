import { it, expect } from "vitest";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  addPastedSourceForUser,
  askNotebookQuestionForUser,
} from "@/features/notebook-studio/service";
it.runIf(process.env.LORN_NOTEBOOK_AI === "1")(
  "Yeni belgelerle Türkçe yanıt ve doğru kaynak değerlendirmesi",
  async () => {
    const u = await db.user.create({
      data: { email: crypto.randomUUID() + "@lorn.test", name: "Pilot", passwordHash: "mock" },
    });
    const actor = { ...u, role: "STUDENT" as const };
    try {
      const { id: notebookId } = await createNotebookForUser(
        { title: "Araştırma raporları", folderId: null, description: "" },
        actor,
      );
      for (const [title, content] of [
        [
          "İklim",
          "Karınca İstasyonu 2018 yılında kuruldu. Ocak ayında ortalama sıcaklık 7 derece olarak ölçüldü. İstasyonda rüzgâr hızı anemometre ile ölçülür.",
        ],
        [
          "Kütüphane",
          "Kuzey Kütüphanesi pazartesi günleri kapalıdır. Ödünç kitaplar için iade süresi 21 gündür. Çocuk salonu ikinci katta yer alır.",
        ],
        [
          "Atölye",
          "Robotik atölyesi İzmir kentinde düzenlendi. Sabah oturumuna 14 öğrenci katıldı. Öğleden sonraki oturuma 17 öğrenci katıldı. Katılımcılar Python kullandı.",
        ],
        [
          "Biyoloji",
          "Kalp kanı damarlara pompalayan kaslı bir organdır. Alyuvarlar dokulara oksijen taşır. Akyuvarlar vücudu enfeksiyonlara karşı savunur.",
        ],
      ] as const)
        await addPastedSourceForUser({ notebookId, title, content, sourceType: "TEXT" }, actor);
      const cases = [
        ["Karınca İstasyonu hangi yıl kuruldu?", /2018/, "İklim"],
        ["Ocak ayında sıcaklık kaç dereceydi?", /7 derece/i, "İklim"],
        ["Rüzgâr hızını ölçmek için hangi alet kullanılır?", /anemometre/i, "İklim"],
        ["Kuzey Kütüphanesi hangi gün kapalı?", /pazartesi/i, "Kütüphane"],
        ["Kitapların iade süresi kaç gündür?", /21/, "Kütüphane"],
        ["Çocuk salonu hangi katta?", /ikinci/i, "Kütüphane"],
        ["Robotik atölyesi nerede düzenlendi?", /İzmir/, "Atölye"],
        ["Oturumlara toplam kaç öğrenci katıldı?", /31 öğrenci/, "Atölye"],
        ["Sabah oturumuna kaç öğrenci katıldı?", /14/, "Atölye"],
        ["Yürek ne işe yarar?", /pompala/i, "Biyoloji"],
        ["Alyuvarlar ne taşır?", /oksijen/i, "Biyoloji"],
        ["Akyuvarlar neye karşı savunma yapar?", /enfeksiyon/i, "Biyoloji"],
        ["Kuzey Kütüphanesi hangi yıl açıldı?", /bulunamadı/, ""],
        ["Jüpiter'in kaç halkası var?", /bulunamadı/, ""],
      ] as const;
      let count = 0;
      for (const [question, pattern, source] of cases) {
        const { message, model } = await askNotebookQuestionForUser(
          { notebookId, question },
          actor,
        );
        const ok =
          pattern.test(message.content) &&
          (source
            ? message.citations.some((c) => c.sourceTitle === source)
            : !message.citations.length);
        if (ok) count++;
        console.log(
          ok ? "OK" : "MISS",
          question,
          model,
          message.content.slice(0, 180),
          message.citations.map((c) => c.sourceTitle),
        );
      }
      console.log("Doğru yanıt ve atıf", count, "/", cases.length);
      expect(count).toBe(cases.length);
    } finally {
      await db.user.delete({ where: { id: u.id } });
    }
  },
  240000,
);
