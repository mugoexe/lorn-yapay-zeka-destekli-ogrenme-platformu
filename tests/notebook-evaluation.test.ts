import { it, expect } from "vitest";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  addPastedSourceForUser,
  askNotebookQuestionForUser,
} from "@/features/notebook-studio/service";
it.runIf(process.env.LORN_NOTEBOOK_AI === "1")(
  "Bağımsız metinler üzerinde yanıt ve atıf ölçümü",
  async () => {
    const user = await db.user.create({
      data: { email: crypto.randomUUID() + "@lorn.test", name: "Ölçüm", passwordHash: "mock" },
    });
    const actor = { ...user, role: "STUDENT" as const };
    try {
      const { id: notebookId } = await createNotebookForUser(
        { title: "Alan çalışması", folderId: null, description: "" },
        actor,
      );
      for (const [title, content] of [
        [
          "Müze",
          "Pera Arşivi 1996 yılında açıldı. Arşivde 850 fotoğraf saklanıyor. Fotoğrafların korunması için nem oranı yüzde 42 düzeyinde tutuluyor.",
        ],
        [
          "Su",
          "Sazlı Gölü kıyısında suyun pH değeri 7,4 olarak ölçüldü. Kıyıdaki sazlar su kuşlarına barınak sağlar. Derinlik ölçümlerinde sonar kullanıldı.",
        ],
        [
          "Deneme",
          "Çimlenme deneyinde mavi kutuya 32 tohum yerleştirildi. Sarı kutuya 19 tohum yerleştirildi. Çimlenme oranı mavi kutuda daha yüksek çıktı.",
        ],
      ] as const)
        await addPastedSourceForUser({ notebookId, title, content, sourceType: "TEXT" }, actor);
      const cases = [
        ["Pera Arşivi hangi yıl açıldı?", /1996/, "Müze"],
        ["Arşivde kaç fotoğraf var?", /850/, "Müze"],
        ["Fotoğrafları korumak için nem oranı ne olmalı?", /42/, "Müze"],
        ["Göl kıyısında pH değeri kaçtı?", /7[,.]4/, "Su"],
        ["Sazlar hangi canlılara barınak sağlar?", /kuş/, "Su"],
        ["Derinlik ölçümlerinde ne kullanıldı?", /sonar/i, "Su"],
        ["Kutulara toplam kaç tohum yerleştirildi?", /51/, "Deneme"],
        ["Çimlenme oranı hangi kutuda daha yüksek çıktı?", /mavi/i, "Deneme"],
        ["Fotoğrafları kim çekti?", /bulunamadı/, ""],
        ["Sazlı Gölü hangi yıl kurudu?", /bulunamadı/, ""],
      ] as const;
      let count = 0;
      for (const [question, pattern, source] of cases) {
        const { message } = await askNotebookQuestionForUser({ notebookId, question }, actor);
        const ok =
          pattern.test(message.content) &&
          (source
            ? message.citations.some((c) => c.sourceTitle === source)
            : !message.citations.length);
        if (ok) count++;
        console.log(ok ? "OK" : "MISS", question, message.content.slice(0, 180));
      }
      console.log("Bağımsız ölçüm", count, "/", cases.length);
      expect(count).toBeGreaterThanOrEqual(9);
    } finally {
      await db.user.delete({ where: { id: user.id } });
    }
  },
  180000,
);
