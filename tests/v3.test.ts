import { it, expect } from "vitest";
import { db } from "@/server/db";
import { registerUser } from "@/features/auth/service";
import { createStudySetForUser } from "@/features/sets/service";
import { recordCardSm2Review } from "@/features/study/service";
import { todayFor } from "@/features/study/today";
import { startExam, saveTestAttemptForUser } from "@/features/test-engine/service";
const student = () =>
  registerUser({
    name: "V3 öğrenci",
    email: crypto.randomUUID() + "@lorn.test",
    password: "Password123!",
    role: "STUDENT",
  });
async function set(owner: Awaited<ReturnType<typeof student>>, visibility = "PRIVATE") {
  const { id } = await createStudySetForUser(
    { title: "Fizik 101", visibility, cards: [{ term: "Direnç", definition: "Ohm", hint: "" }] },
    owner,
  );
  const card = await db.flashcard.findFirstOrThrow({ where: { setId: id } });
  return { id, cardId: card.id };
}
const config = {
  questionCount: 1,
  answerWith: "TERM",
  includeWritten: true,
  includeMatching: false,
  includeTrueFalse: false,
  includeMultipleChoice: false,
};
it("Eşzamanlı aynı olay tek SM-2 ve tek gün kaydı üretir", async () => {
  const owner = await student();
  const { cardId } = await set(owner);
  const input = { cardId, eventId: crypto.randomUUID(), rating: 2 };
  const [a, b] = await Promise.all([
    recordCardSm2Review(input, owner),
    recordCardSm2Review(input, owner),
  ]);
  expect(a).toEqual(b);
  expect(await db.reviewEvent.count({ where: { cardId } })).toBe(1);
  expect((await db.reviewDay.findFirstOrThrow({ where: { userId: owner.id } })).count).toBe(1);
  await expect(recordCardSm2Review({ ...input, rating: 3 }, owner)).rejects.toMatchObject({
    statusCode: 409,
  });
  await db.user.delete({ where: { id: owner.id } });
  expect(await db.reviewEvent.count({ where: { cardId } })).toBe(0);
});
it("Boş yanıt kayda girmez, yanlışlar birikir ve doğru yanıt kontrol bekler", async () => {
  const owner = await student();
  const { id } = await set(owner);
  async function run(answer: string, dontKnow = false) {
    const session = await startExam(id, config, owner);
    return saveTestAttemptForUser(
      {
        sessionId: session.id,
        answers: [{ questionId: session.questions[0]!.id, answer, dontKnow }],
      },
      owner,
    );
  }
  await run("");
  expect((await todayFor(owner)).mistakes).toHaveLength(0);
  await run("", true);
  expect((await todayFor(owner)).mistakes[0]?.reason).toBe("UNKNOWN");
  await run("Yanlış");
  await run("Yanlış");
  expect((await todayFor(owner)).mistakes).toMatchObject([{ misses: 3, status: "OPEN" }]);
  await run("Direnç");
  expect((await todayFor(owner)).mistakes[0]?.status).toBe("PENDING");
  await run("Hata");
  expect((await todayFor(owner)).mistakes[0]?.status).toBe("OPEN");
  await db.user.delete({ where: { id: owner.id } });
});
it("Üç set, tekilleştirme, erişim iptali ve silinmiş kart", async () => {
  const owner = await student(),
    viewer = await student();
  const sets = [];
  for (let i = 0; i < 3; i++) {
    const s = await set(owner, "PUBLIC");
    sets.push(s);
    await recordCardSm2Review(
      { cardId: s.cardId, rating: 2 },
      viewer,
      new Date(Date.now() - 10 * 86400000),
    );
  }
  const id = sets[0]!.id;
  const session = await startExam(id, config, viewer);
  await saveTestAttemptForUser(
    { sessionId: session.id, answers: [{ questionId: session.questions[0]!.id, answer: "wrong" }] },
    viewer,
  );
  expect((await todayFor(viewer)).queue).toHaveLength(3);
  await db.studySet.update({ where: { id }, data: { visibility: "PRIVATE" } });
  await db.flashcard.delete({ where: { id: sets[1]!.cardId } });
  const today = await todayFor(viewer);
  expect(today.queue.map((c) => c.id)).toEqual([sets[2]!.cardId]);
  expect(today.mistakes).toHaveLength(0);
  await db.user.deleteMany({ where: { id: { in: [owner.id, viewer.id] } } });
});

import { recheckFor } from "@/features/study/recheck";
it("48 saatten erken yanıt, başka hesap, ikinci teslim ve 96 saat sınırı", async () => {
  const owner = await student(),
    other = await student();
  try {
    const { id } = await set(owner);
    const s = await startExam(id, config, owner);
    const now = new Date();
    await saveTestAttemptForUser(
      { sessionId: s.id, answers: [{ questionId: s.questions[0]!.id, answer: "hata" }] },
      owner,
      now,
    );
    const when = (h: number) => new Date(+now + h * 3600000);
    const check = (await todayFor(owner, now)).checks.list[0]!;
    expect(check.ready).toBe(false);
    const answer = { type: "answer", id: check.id, answer: "Ohm" };
    await expect(recheckFor(answer, owner, when(47))).rejects.toMatchObject({ statusCode: 409 });
    await expect(recheckFor(answer, other, when(48))).rejects.toMatchObject({ statusCode: 409 });
    await expect(recheckFor(answer, owner, when(96))).rejects.toMatchObject({ statusCode: 409 });
    expect((await todayFor(owner, when(96))).checks.expired).toBe(1);
    const results = await Promise.allSettled([
      recheckFor(answer, owner, when(48)),
      recheckFor(answer, owner, when(48)),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const report = await todayFor(owner, when(49));
    expect(report.checks.passed).toBe(1);
    expect(report.mistakes).toHaveLength(0);
  } finally {
    await db.user.deleteMany({ where: { id: { in: [owner.id, other.id] } } });
  }
});
it("İpucuyla doğru yanıt bağımsız başarı değildir", async () => {
  const owner = await student();
  try {
    const { id } = await set(owner);
    const s = await startExam(id, config, owner);
    const now = new Date(),
      later = new Date(+now + 49 * 3600000);
    await saveTestAttemptForUser(
      {
        sessionId: s.id,
        answers: [{ questionId: s.questions[0]!.id, answer: "", dontKnow: true }],
      },
      owner,
      now,
    );
    const item = (await todayFor(owner, later)).checks.list[0]!;
    expect(item.question).toContain("Direnç");
    await recheckFor({ id: item.id, type: "hint" }, owner, later);
    await recheckFor({ id: item.id, type: "answer", answer: "Ohm" }, owner, later);
    expect((await todayFor(owner, later)).checks).toMatchObject({ passed: 0, attempted: 1 });
  } finally {
    await db.user.delete({ where: { id: owner.id } });
  }
});
it("Onaylı farklı soru zamanı geldiğinde sunulur ve ayrı raporlanır", async () => {
  const owner = await student();
  try {
    const { id, cardId } = await set(owner);
    const question = "12 V ve 4 ohm için akım kaç amperdir?";
    await db.flashcard.update({
      where: { id: cardId },
      data: { alternateJson: JSON.stringify({ question, expected: "3" }) },
    });
    const s = await startExam(id, config, owner);
    const now = new Date(),
      later = new Date(+now + 49 * 3600000);
    await saveTestAttemptForUser(
      { sessionId: s.id, answers: [{ questionId: s.questions[0]!.id, answer: "hata" }] },
      owner,
      now,
    );
    const item = (await todayFor(owner, later)).checks.list[0]!;
    expect(item.question).toBe(question);
    await recheckFor({ id: item.id, type: "answer", answer: "3" }, owner, later);
    expect((await todayFor(owner, later)).checks).toMatchObject({ pairedPassed: 1, paired: 1 });
  } finally {
    await db.user.delete({ where: { id: owner.id } });
  }
});
