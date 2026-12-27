import { it, expect } from "vitest";
import { db } from "@/server/db";
import { registerUser } from "@/features/auth/service";
import { createStudySetForUser, updateStudySetForUser } from "@/features/sets/service";
import {
  getStudySessionDeck,
  recordCardSm2Review,
  getStudyDashboardStats,
} from "@/features/study/service";
const today = new Date("2026-12-21T13:00:00Z");
const yesterday = new Date("2026-12-20T13:00:00Z");
async function setup() {
  const owner = await registerUser({
    name: "Test Owner",
    email: crypto.randomUUID() + "@lorn.test",
    password: "Password123!",
    role: "STUDENT",
  });
  const input = {
    title: "Study review",
    visibility: "PRIVATE",
    cards: [{ term: "Example", definition: "Unchanged example", hint: "" }],
  };
  const { id } = await createStudySetForUser(input, owner);
  const cardId = (await getStudySessionDeck(id, owner)).cards[0]!.id;
  const rate = (now = today) => recordCardSm2Review({ cardId, rating: 2 }, owner, now);
  const where = { userId: owner.id, cardId };
  return {
    owner,
    input: { ...input, id },
    cardId,
    rate,
    where,
    cleanup: () => db.user.delete({ where: { id: owner.id } }),
  };
}
it("Başlık ve içerik değişikliği ile sıralama kart ilerlemesini korur", async () => {
  const { owner, input, cardId, rate, where, cleanup } = await setup();
  try {
    await rate();
    await updateStudySetForUser({ ...input, title: "New title" }, owner);
    expect(await db.studyProgress.count({ where })).toBe(1);
    await updateStudySetForUser(
      {
        ...input,
        cards: [
          { term: "New", definition: "Added" },
          { ...input.cards[0], id: cardId, term: "Edited" },
        ],
      },
      owner,
    );
    expect((await getStudySessionDeck(input.id, owner)).cards[1]).toMatchObject({
      id: cardId,
      term: "Edited",
      sm2: { repetitions: 1 },
    });
  } finally {
    await cleanup();
  }
});
it("Yinelenen veya geçersiz kart kimliği tüm düzenlemeyi geri alır", async () => {
  const { owner, input, cardId, cleanup } = await setup();
  try {
    const card = { ...input.cards[0], id: cardId };
    for (const id of [cardId, "unknown"])
      await expect(
        updateStudySetForUser(
          { ...input, title: "Changed", cards: [card, { ...card, id }] },
          owner,
        ),
      ).rejects.toMatchObject({ statusCode: 400 });
    expect((await getStudySessionDeck(input.id, owner)).title).toBe(input.title);
  } finally {
    await cleanup();
  }
});
it("Aynı kartın iki günlük etkinliği ve günlük hedef ayrı hesaplanır", async () => {
  const { owner, rate, cleanup } = await setup();
  try {
    await rate(yesterday);
    await rate();
    const stats = await getStudyDashboardStats(owner, today);
    expect(stats.heatmapDays.slice(-2).map((d) => d.count)).toEqual([1, 1]);
    expect(stats.reviewsToday).toBe(1);
    expect(stats.dailyStreak).toBe(2);
  } finally {
    await cleanup();
  }
});
it("İki eş zamanlı tekrar da işlenir", async () => {
  const { owner, where, rate, cleanup } = await setup();
  try {
    await Promise.all([rate(), rate()]);
    expect((await db.studyProgress.findFirstOrThrow({ where })).repetitions).toBe(2);
    expect((await getStudyDashboardStats(owner, today)).reviewsToday).toBe(2);
  } finally {
    await cleanup();
  }
});
it("Eski kaydın son günü bir kez geçmişe taşınır", async () => {
  const { owner, where, rate, cleanup } = await setup();
  try {
    await db.studyProgress.create({ data: { ...where, updatedAt: yesterday } });
    await rate();
    await rate();
    expect(
      (await getStudyDashboardStats(owner, today)).heatmapDays.slice(-2).map((d) => d.count),
    ).toEqual([1, 2]);
  } finally {
    await cleanup();
  }
});
