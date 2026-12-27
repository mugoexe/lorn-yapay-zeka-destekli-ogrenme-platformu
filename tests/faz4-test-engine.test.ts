import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { evaluateWrittenAnswer } from "@/features/test-engine/evaluator";
import {
  generateTestQuestions,
  gradeTestSubmission,
  type TestSourceCard,
} from "@/features/test-engine/generator";
import { startExam, saveTestAttemptForUser } from "@/features/test-engine/service";
import { registerUser } from "@/features/auth/service";
import { createStudySetForUser } from "@/features/sets/service";
import { getLibraryViewData } from "@/features/library/service";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

const sampleDeck: TestSourceCard[] = [
  { id: "k1", term: "holiday", definition: "tatil" },
  { id: "k2", term: "sea", definition: "deniz" },
  { id: "k3", term: "shell", definition: "deniz kabuğu" },
  { id: "k4", term: "beach", definition: "kumsal" },
  { id: "k5", term: "sightseeing", definition: "gezi" },
  { id: "k6", term: "diving", definition: "dalış" },
];

describe("Faz 4 — Özelleştirilebilir Sınav Motoru, Yazılı Değerlendirme ve TestAttempt Güvenliği", () => {
  it("4 soru tipini üretir, 1–2 kartlı küçük setlere uyum sağlar ve 150 soruyu < 30ms içinde oluşturur", () => {
    const questions = generateTestQuestions(sampleDeck, {
      questionCount: 6,
      answerWith: "TERM",
      includeTrueFalse: true,
      includeMultipleChoice: true,
      includeMatching: true,
      includeWritten: true,
    });

    expect(questions).toHaveLength(6);
    const presentTypes = new Set(questions.map((q) => q.type));
    expect(presentTypes.has("TRUE_FALSE")).toBe(true);
    expect(presentTypes.has("MULTIPLE_CHOICE")).toBe(true);
    expect(presentTypes.has("MATCHING")).toBe(true);
    expect(presentTypes.has("WRITTEN")).toBe(true);

    // 2 kartlı küçük sette çoktan seçmeli kopya şık üretmez
    const tinyQuestions = generateTestQuestions(sampleDeck.slice(0, 2), {
      questionCount: 2,
      answerWith: "DEFINITION",
      includeTrueFalse: false,
      includeMultipleChoice: true,
      includeMatching: false,
      includeWritten: false,
    });
    expect(tinyQuestions[0]?.options).toHaveLength(2);

    // 150 kartlık büyük sette < 30ms performans hedefi
    const largeDeck: TestSourceCard[] = Array.from({ length: 150 }, (_, idx) => ({
      id: `lg-${idx}`,
      term: `Terim ${idx}`,
      definition: `Açıklama metni ${idx}`,
    }));
    const t0 = performance.now();
    const largeExam = generateTestQuestions(largeDeck, {
      questionCount: 150,
      answerWith: "BOTH",
      includeTrueFalse: true,
      includeMultipleChoice: true,
      includeMatching: true,
      includeWritten: true,
    });
    const elapsedMs = performance.now() - t0;
    expect(largeExam).toHaveLength(150);
    expect(elapsedMs).toBeLessThan(30);
  });

  it("yazılı yanıt değerlendiricisi Türkçe karakter, parantez ve küçük yazım hatalarını tolere eder", () => {
    expect(evaluateWrittenAnswer("DENİZ KABUĞU", "deniz kabuğu").correct).toBe(true);
    expect(evaluateWrittenAnswer("deniz kabugu", "deniz kabuğu").correct).toBe(true);
    expect(evaluateWrittenAnswer("sightseein", "sightseeing").correct).toBe(true);
    expect(evaluateWrittenAnswer("Precision", "Kesinlik (Precision)").correct).toBe(true);
    expect(evaluateWrittenAnswer("sand", "sea").correct).toBe(false);
  });

  it("Bilmiyorum seçeneğini boş/bilmiyorum olarak ayırır ve puanı doğru hesaplar", () => {
    const questions = generateTestQuestions(sampleDeck.slice(0, 4), {
      questionCount: 4,
      answerWith: "TERM",
      includeTrueFalse: false,
      includeMultipleChoice: false,
      includeMatching: false,
      includeWritten: true,
    });

    const q0 = questions[0]!;
    const q1 = questions[1]!;
    const q2 = questions[2]!;

    const graded = gradeTestSubmission(questions, {
      [q0.id]: { answer: q0.correctAnswer },
      [q1.id]: { answer: "tamamen_yanlis_cevap" },
      [q2.id]: { answer: "", dontKnow: true },
      // q3 hiç yanıtlanmadı -> dontKnow sayılır
    });

    expect(graded.totalQuestions).toBe(4);
    expect(graded.correctCount).toBe(1);
    expect(graded.wrongCount).toBe(1);
    expect(graded.dontKnowCount).toBe(2);
    expect(graded.scorePercent).toBe(25);
  });

  it("TestAttempt kaydında Zod tutarlılığını ve PRIVATE set IDOR korumasını uygular", async () => {
    resetRateLimitsForTests();
    const tag = `${Date.now()}`;
    const owner = await registerUser({
      name: "Faz4 Sahip",
      email: `faz4-owner-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const intruder = await registerUser({
      name: "Faz4 Yetkisiz",
      email: `faz4-intruder-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const privateSet = await createStudySetForUser(
      {
        title: `Faz4 Gizli Sınav Seti ${tag}`,
        description: "Gizli",
        visibility: "PRIVATE",
        folderId: null,
        classId: null,
        cards: [
          { term: "PLC", definition: "Programlanabilir Mantıksal Denetleyici", hint: "" },
          { term: "HMI", definition: "İnsan Makine Arayüzü", hint: "" },
        ],
      },
      owner,
    );

    const session = await startExam(
      privateSet.id,
      {
        questionCount: 2,
        answerWith: "TERM",
        includeMultipleChoice: true,
        includeTrueFalse: false,
        includeWritten: false,
        includeMatching: false,
      },
      owner,
    );
    const validPayload = {
      sessionId: session.id,
      answers: session.questions.map((q) => ({
        questionId: q.id,
        answer: q.promptText.startsWith("Program") ? "PLC" : "HMI",
      })),
    };
    expect(session.questions.every((q) => !q.correctAnswer)).toBe(true);
    await expect(
      saveTestAttemptForUser(
        { ...validPayload, answers: [validPayload.answers[0], validPayload.answers[0]] },
        owner,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      saveTestAttemptForUser(
        { ...validPayload, answers: [{ questionId: "foreign", answer: "PLC" }] },
        owner,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    // Başka kullanıcının PRIVATE setine sınav sonucu kaydetme girişimi (IDOR -> 403)
    await expect(saveTestAttemptForUser(validPayload, intruder)).rejects.toMatchObject({
      statusCode: 403,
    });

    // Tutarsız sayı (correctCount + dontKnowCount > totalQuestions) reddedilmeli (400)
    await expect(
      saveTestAttemptForUser({ ...validPayload, correctCount: 2, dontKnowCount: 1 }, owner),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Sahip kullanıcı sınav sonucunu kaydeder ve Kütüphanem Deneme Testleri listesinde görür
    const saved = await saveTestAttemptForUser(validPayload, owner);
    expect(saved.scorePercent).toBe(100);

    expect((await saveTestAttemptForUser(validPayload, owner)).id).toBe(saved.id);
    await expect(
      saveTestAttemptForUser({ ...validPayload, answers: [] }, owner),
    ).rejects.toMatchObject({ statusCode: 409 });
    const lib = await getLibraryViewData({ tab: "tests" }, owner);
    expect(lib.testAttempts.some((a) => a.id === saved.id)).toBe(true);

    await db.user.deleteMany({ where: { id: { in: [owner.id, intruder.id] } } });
  }, 20_000);
});
