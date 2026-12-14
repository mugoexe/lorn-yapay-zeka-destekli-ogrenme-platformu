import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  calculateSm2,
  INITIAL_SM2_STATE,
  MIN_EASE_FACTOR,
  previewSm2Intervals,
} from "@/lib/sm2";
import {
  buildLearnChoices,
  isWrittenAnswerCorrect,
  sortCardsByWeakness,
} from "@/features/study/learn-engine";
import {
  computeNextDailyStreak,
  getStudyDashboardStats,
  getStudySessionDeck,
  recordCardSm2Review,
  type StudyCardItem,
} from "@/features/study/service";
import { registerUser } from "@/features/auth/service";
import { createStudySetForUser } from "@/features/sets/service";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

describe("Faz 3 — SM-2 Aralıklı Tekrar, Adaptif Learn Motoru ve StudyProgress Güvenliği", () => {
  const fixedNow = new Date("2026-12-14T12:00:00.000Z");

  it("SM-2 ilk tekrar, Easy büyümesi, Repeat sıfırlaması ve easeFactor >= 1.3 alt sınırını korur", () => {
    const preview = previewSm2Intervals(INITIAL_SM2_STATE, fixedNow);
    expect(preview[0]).toBe("≤ 5 dk");
    expect(preview[1]).toBe("1 gün");
    expect(preview[2]).toBe("3 gün");
    expect(preview[3]).toBe("1 hafta");

    // Ardışık Easy (3) değerlendirmeleri aralığı büyütür
    const rep1 = calculateSm2(INITIAL_SM2_STATE, 3, fixedNow);
    expect(rep1.repetitions).toBe(1);
    expect(rep1.intervalDays).toBe(7);
    expect(rep1.easeFactor).toBeCloseTo(2.65, 2);

    const rep2 = calculateSm2(rep1, 3, fixedNow);
    expect(rep2.repetitions).toBe(2);
    expect(rep2.intervalDays).toBe(14);

    const rep3 = calculateSm2(rep2, 3, fixedNow);
    expect(rep3.repetitions).toBe(3);
    expect(rep3.intervalDays).toBeGreaterThan(30);

    // Yanlış / Tekrar Et (0) repetitions sayacını sıfırlar ve 5 dk sonraya planlar
    const reset = calculateSm2(rep3, 0, fixedNow);
    expect(reset.repetitions).toBe(0);
    expect(reset.nextReviewAt.getTime() - fixedNow.getTime()).toBe(5 * 60 * 1000);
    expect(reset.intervalLabel).toBe("≤ 5 dk");

    // 25 kez üst üste Repeat (0) verilse dahi easeFactor 1.3 altına düşemez
    let state = { ...INITIAL_SM2_STATE };
    for (let i = 0; i < 25; i += 1) {
      state = calculateSm2(state, 0, fixedNow);
    }
    expect(state.easeFactor).toBe(MIN_EASE_FACTOR);
  });

  it("Learn motoru Türkçe yazılı yanıtları, küçük set çeldiricilerini ve zayıf kart sıralamasını doğru yönetir", () => {
    expect(isWrittenAnswerCorrect("  KESİNLİK ", "Kesinlik (Precision)")).toBe(true);
    expect(isWrittenAnswerCorrect("precision", "Kesinlik (Precision)")).toBe(true);
    expect(isWrittenAnswerCorrect("yanlış kavram", "Kesinlik (Precision)")).toBe(false);

    const sampleCards: StudyCardItem[] = [
      {
        id: "c1",
        position: 0,
        term: "Güçlü Kart",
        definition: "Tanım 1",
        hint: null,
        sm2: {
          easeFactor: 2.7,
          intervalDays: 14,
          repetitions: 3,
          nextReviewAt: "2026-12-28T00:00:00.000Z",
          lastRating: 3,
          isDue: false,
        },
      },
      {
        id: "c2",
        position: 1,
        term: "Zayıf Kart",
        definition: "Tanım 2",
        hint: null,
        sm2: {
          easeFactor: 1.8,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: null,
          lastRating: 0,
          isDue: true,
        },
      },
    ];

    const sorted = sortCardsByWeakness(sampleCards);
    expect(sorted[0]?.id).toBe("c2");

    // Sadece 2 kartlı küçük bir sette çeldirici üretimi taşma veya kopya şık üretmez
    const choices = buildLearnChoices(sampleCards[1]!, sampleCards, 4);
    expect(choices).toHaveLength(2);
    expect(choices).toContain("Zayıf Kart");
    expect(choices).toContain("Güçlü Kart");
  });

  it("günlük seri (streak) hesaplaması aynı gün, ardışık gün ve kopuk günleri doğru hesaplar", () => {
    const day1 = new Date("2026-12-10T10:00:00.000Z");
    const day1Later = new Date("2026-12-10T21:00:00.000Z");
    const day2 = new Date("2026-12-11T09:00:00.000Z");
    const day5 = new Date("2026-12-14T09:00:00.000Z");

    expect(computeNextDailyStreak(0, null, day1)).toBe(1);
    expect(computeNextDailyStreak(3, day1, day1Later)).toBe(3);
    expect(computeNextDailyStreak(3, day1, day2)).toBe(4);
    expect(computeNextDailyStreak(4, day2, day5)).toBe(1);
  });

  it("StudyProgress kaydında Zod puan sınırını (0..3) ve PRIVATE set IDOR korumasını uygular", async () => {
    resetRateLimitsForTests();
    const tag = `${Date.now()}`;
    const owner = await registerUser({
      name: "Faz3 Sahip",
      email: `faz3-owner-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const intruder = await registerUser({
      name: "Faz3 Yetkisiz",
      email: `faz3-intruder-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const createdSet = await createStudySetForUser(
      {
        title: `Faz3 SM2 Seti ${tag}`,
        description: "Gizli çalışma seti",
        visibility: "PRIVATE",
        folderId: null,
        classId: null,
        cards: [{ term: "SM-2", definition: "SuperMemo 2 Aralıklı Tekrar", hint: "" }],
      },
      owner,
    );

    const deck = await getStudySessionDeck(createdSet.id, owner, fixedNow);
    const cardId = deck.cards[0]!.id;

    // Geçersiz SM-2 puanı (4) reddedilmeli
    await expect(
      recordCardSm2Review({ cardId, rating: 4 }, owner, fixedNow),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Başka kullanıcının PRIVATE setindeki karta SM-2 puanı gönderme girişimi (IDOR -> 403)
    await expect(
      recordCardSm2Review({ cardId, rating: 2 }, intruder, fixedNow),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Sahip kullanıcı kartı Repeat (0) olarak değerlendirir -> 5 dk sonra tekrar, seri = 1
    const r0 = await recordCardSm2Review({ cardId, rating: 0 }, owner, fixedNow);
    expect(r0.repetitions).toBe(0);
    expect(r0.dailyStreak).toBe(1);

    // 10 dakika sonra kontrol edildiğinde bu kart "Bugün Tekrar Edilecek" sayacında görünür
    const tenMinLater = new Date(fixedNow.getTime() + 10 * 60 * 1000);
    const statsDue = await getStudyDashboardStats(owner, tenMinLater);
    expect(statsDue.dueTodayCount).toBe(1);
    expect(statsDue.dailyStreak).toBe(1);

    // Sahip kullanıcı kartı Easy (3) olarak değerlendirir -> dueTodayCount 0'a düşer
    await recordCardSm2Review({ cardId, rating: 3 }, owner, tenMinLater);
    const statsAfterEasy = await getStudyDashboardStats(owner, tenMinLater);
    expect(statsAfterEasy.dueTodayCount).toBe(0);
    expect(statsAfterEasy.reviewedTotalCount).toBe(1);

    await db.user.deleteMany({
      where: { id: { in: [owner.id, intruder.id] } },
    });
  }, 20_000);
});

