import { it, expect } from "vitest";
import { db } from "@/server/db";
import { progressFor, rewards, localPlan } from "@/features/progress/service";
import { priority, practicePath } from "@/features/progress/service-client";
import { createStudySetForUser } from "@/features/sets/service";
import { recordCardSm2Review } from "@/features/study/service";
it("XP, seviye ve dört rozet eşiklerde doğru hesaplanır", () => {
  expect(rewards([])).toMatchObject({ xp: 0, level: 1, remaining: 100 });
  expect(rewards([{ count: 19 }])).toMatchObject({ xp: 95, level: 1, remaining: 5 });
  expect(rewards([{ count: 20 }])).toMatchObject({ xp: 100, level: 2, remaining: 100 });
  expect(
    rewards(Array.from({ length: 7 }, () => ({ count: 15 }))).badges.every(
      (b) => b.current >= b.goal,
    ),
  ).toBe(true);
});
it("Konu sıralaması ve eylem, kart değerlendirmesi ile sınav performansına dayanır", () => {
  const t = { id: "set", title: "Ders", seen: 10, weak: 0, accuracy: 30, questions: 10 };
  expect(priority(t)).toBeCloseTo(0.7);
  expect(practicePath(t)).toBe("/sets/set/learn");
  expect(practicePath({ ...t, weak: 1 })).toContain("focus=weak");
  expect(localPlan(t, 15)[0]).toContain("12 dakika");
});
it("Yalnızca kendi tekrarlarını ve erişebildiğin setleri listeler, eski testleri dışlar", async () => {
  const user = async () =>
    db.user
      .create({
        data: { name: "Demo", passwordHash: "test", email: crypto.randomUUID() + "@lorn.test" },
      })
      .then((u) => ({ ...u, role: "STUDENT" as const }));
  const a = await user(),
    b = await user();
  try {
    const { id: setId } = await createStudySetForUser(
      { title: "Ders", visibility: "PUBLIC", cards: [{ term: "Test", definition: "Tanım" }] },
      a,
    );
    const { id: cardId } = await db.flashcard.findFirstOrThrow({ where: { setId } });
    const now = new Date("2026-12-21T10:00Z");
    await recordCardSm2Review({ cardId, rating: 1 }, b, now);
    const attempt = {
      userId: b.id,
      setId,
      totalQuestions: 10,
      correctCount: 4,
      scorePercent: 40,
      questionTypesJson: "[]",
      detailsJson: "[]",
      createdAt: now,
    };
    await db.testAttempt.createMany({
      data: [attempt, { ...attempt, correctCount: 10, createdAt: new Date("2026-10-01") }],
    });
    const stats = await progressFor(b, now);
    expect(stats.topics[0]).toMatchObject({ weak: 1, accuracy: 40, questions: 10 });
    expect(stats.week.at(-1)?.count).toBe(1);
    expect((await progressFor(a, now)).topics).toEqual([]);
    await db.studySet.update({ where: { id: setId }, data: { visibility: "PRIVATE" } });
    expect((await progressFor(b, now)).topics).toEqual([]);
  } finally {
    await db.user.deleteMany({ where: { id: { in: [a.id, b.id] } } });
  }
});
