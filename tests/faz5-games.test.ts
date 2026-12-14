import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  BLOCK_PIECES,
  buildMatchTiles,
  canPlaceBlockPiece,
  computeMatchScore,
  createEmptyBlocksGrid,
  placePieceAndClearLines,
} from "@/features/games/engine";
import {
  getGamesHubOverview,
  getSetLeaderboard,
  saveGameScoreForUser,
} from "@/features/games/service";
import { registerUser } from "@/features/auth/service";
import { createStudySetForUser } from "@/features/sets/service";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

describe("Faz 5 — Oyunlaştırma Motoru (Match, Blocks, Blast), Anti-Hile ve Liderlik Tablosu", () => {
  it("Match kart çiftlerini doğru üretir ve hız bonuslu puan hesaplar", () => {
    const sample = [
      { id: "1", term: "tatil", definition: "holiday" },
      { id: "2", term: "deniz", definition: "sea" },
      { id: "3", term: "kum", definition: "sand" },
    ];
    const tiles = buildMatchTiles(sample, 6);
    expect(tiles).toHaveLength(6);
    expect(tiles.filter((t) => t.kind === "TERM")).toHaveLength(3);
    expect(tiles.filter((t) => t.kind === "DEFINITION")).toHaveLength(3);

    const fastScore = computeMatchScore(3, 6000);
    const slowScore = computeMatchScore(3, 18000);
    expect(fastScore).toBeGreaterThan(slowScore);
  });

  it("Blocks 6x6 bulmaca motoru taşma/çakışmayı önler ve dolan satır/sütunları temizler", () => {
    const grid = createEmptyBlocksGrid(6);
    const singlePiece = BLOCK_PIECES[0]!; // 1x1
    const triplePiece = BLOCK_PIECES[4]!; // 1x3 yatay

    // Sınır dışı yerleştirme reddedilir
    expect(canPlaceBlockPiece(grid, triplePiece, 0, 5)).toBe(false);

    // İlk satırın ilk 5 hücresini doldur, son hücreye 1x1 koyunca tüm satır temizlenmeli
    for (let c = 0; c < 5; c += 1) {
      grid[0]![c] = true;
    }

    const res = placePieceAndClearLines(grid, singlePiece, 0, 5);
    expect(res.placed).toBe(true);
    expect(res.clearedLines).toBe(1);
    expect(res.earnedPoints).toBe(25 + 150);
    expect(res.nextGrid[0]?.every((cell) => cell === false)).toBe(true);
  });

  it("GameScore kaydında fiziksel süre anti-hile sınırını, liderlik sırasını ve IDOR korumasını uygular", async () => {
    resetRateLimitsForTests();
    const tag = `${Date.now()}`;
    const owner = await registerUser({
      name: "Faz5 Oyuncu",
      email: `faz5-owner-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const intruder = await registerUser({
      name: "Faz5 Yetkisiz",
      email: `faz5-intruder-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const privateSet = await createStudySetForUser(
      {
        title: `Faz5 Oyun Seti ${tag}`,
        description: "Gizli oyun seti",
        visibility: "PRIVATE",
        folderId: null,
        classId: null,
        cards: [
          { term: "A", definition: "1", hint: "" },
          { term: "B", definition: "2", hint: "" },
          { term: "C", definition: "3", hint: "" },
          { term: "D", definition: "4", hint: "" },
        ],
      },
      owner,
    );

    // Anti-hile: 4 eşleşmeyi 300ms gibi insanüstü sürede bitirme iddiası reddedilmeli (400)
    await expect(
      saveGameScoreForUser(
        {
          setId: privateSet.id,
          mode: "MATCH",
          score: 1200,
          durationMs: 300,
          matchedCount: 4,
        },
        owner,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Anti-hile: tutarsız şişirilmiş skor (4 eşleşme için 90.000 puan) reddedilmeli (400)
    await expect(
      saveGameScoreForUser(
        {
          setId: privateSet.id,
          mode: "BLAST",
          score: 90_000,
          durationMs: 8000,
          matchedCount: 4,
        },
        owner,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    // IDOR: Başka kullanıcının PRIVATE setine skor yazma ve liderlik okuma engellenmeli (403)
    await expect(
      saveGameScoreForUser(
        {
          setId: privateSet.id,
          mode: "MATCH",
          score: 1400,
          durationMs: 8500,
          matchedCount: 4,
        },
        intruder,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(getSetLeaderboard(privateSet.id, "MATCH", intruder)).rejects.toMatchObject({
      statusCode: 403,
    });

    // Geçerli skorlar kaydedilir ve MATCH modunda en hızlı süre #1 sırada döner
    await saveGameScoreForUser(
      { setId: privateSet.id, mode: "MATCH", score: 1100, durationMs: 12_000, matchedCount: 4 },
      owner,
    );
    await saveGameScoreForUser(
      { setId: privateSet.id, mode: "MATCH", score: 1500, durationMs: 7_500, matchedCount: 4 },
      owner,
    );

    const board = await getSetLeaderboard(privateSet.id, "MATCH", owner);
    expect(board).toHaveLength(2);
    expect(board[0]?.durationMs).toBe(7_500);
    expect(board[0]?.rank).toBe(1);

    // Hız Tutkunu (< 15 sn) ve İlk Oyun rozetleri açılmış olmalı
    const hub = await getGamesHubOverview(owner);
    expect(hub.badges.find((b) => b.id === "first-game")?.unlocked).toBe(true);
    expect(hub.badges.find((b) => b.id === "speed-matcher")?.unlocked).toBe(true);

    await db.user.deleteMany({ where: { id: { in: [owner.id, intruder.id] } } });
  }, 20_000);
});

