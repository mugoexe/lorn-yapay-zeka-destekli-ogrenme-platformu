"use client";

import * as React from "react";
import { Flag, Grid2x2, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import {
  BLOCK_PIECES,
  canPlaceBlockPiece,
  createEmptyBlocksGrid,
  hasAnyValidPlacement,
  placePieceAndClearLines,
  type BlockPiece,
  type BlocksGrid,
  type GameCardItem,
} from "@/features/games/engine";
import {
  playLineClearTone,
  playMatchErrorTone,
  playMatchSuccessTone,
} from "@/features/games/sound-fx";
import { saveGameScoreAction } from "@/features/games/actions";
import type { LeaderboardEntry } from "@/features/games/service";
import { StudyHeader } from "@/features/study/study-header";
import { LeaderboardCard } from "@/features/games/leaderboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface BlocksGameProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  cards: GameCardItem[];
  initialLeaderboard: LeaderboardEntry[];
}

const EMPTY_GAME_CARD: GameCardItem = { id: "empty", term: "", definition: "" };

export default function BlocksGame({
  setId,
  setTitle,
  isAuthenticated,
  cards,
  initialLeaderboard,
}: BlocksGameProps) {
  const [grid, setGrid] = React.useState<BlocksGrid>(() => createEmptyBlocksGrid());
  const [qIndex, setQIndex] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [solvedCount, setSolvedCount] = React.useState(0);
  const [earnedPiece, setEarnedPiece] = React.useState<BlockPiece | null>(null);
  const [muted, setMuted] = React.useState(false);
  const [finished, setFinished] = React.useState(false);
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardEntry[]>(initialLeaderboard);
  const startedAtRef = React.useRef<number>(Date.now());

  const currentCard = cards[qIndex % Math.max(1, cards.length)] ?? EMPTY_GAME_CARD;
  const choices = React.useMemo(() => {
    if (cards.length === 0) return [];
    const targetNorm = currentCard.term.trim().toLowerCase();
    const distractors = Array.from(
      new Set(
        cards
          .filter((c) => c.id !== currentCard.id && c.term.trim().toLowerCase() !== targetNorm)
          .map((c) => c.term),
      ),
    ).sort(() => Math.random() - 0.5);
    return [currentCard.term, ...distractors.slice(0, 3)].sort(() => Math.random() - 0.5);
  }, [currentCard, cards]);

  async function endAndSave(finalScore: number, count: number) {
    setFinished(true);
    if (!isAuthenticated || count < 1) return;
    const elapsed = Math.max(count * 500 + 1500, Date.now() - startedAtRef.current);
    const res = await saveGameScoreAction({
      setId,
      mode: "BLOCKS",
      score: finalScore,
      durationMs: elapsed,
      matchedCount: count,
    });
    if (res.ok && res.data?.leaderboard) {
      setLeaderboard(res.data.leaderboard);
    }
  }

  function handleAnswer(selectedTerm: string) {
    if (finished || earnedPiece) return;
    if (selectedTerm === currentCard.term) {
      playMatchSuccessTone(muted);
      const randomPiece = BLOCK_PIECES[Math.floor(Math.random() * BLOCK_PIECES.length)]!;
      if (!hasAnyValidPlacement(grid, randomPiece)) {
        void endAndSave(score + 50, solvedCount + 1);
        return;
      }
      setEarnedPiece(randomPiece);
      setSolvedCount((c) => c + 1);
    } else {
      playMatchErrorTone(muted);
      setQIndex((i) => i + 1);
    }
  }

  function handleCellClick(r: number, c: number) {
    if (!earnedPiece || finished) return;
    const result = placePieceAndClearLines(grid, earnedPiece, r, c);
    if (!result.placed) {
      playMatchErrorTone(muted);
      return;
    }
    if (result.clearedLines > 0) {
      playLineClearTone(muted);
    } else {
      playMatchSuccessTone(muted);
    }
    setGrid(result.nextGrid);
    setScore((s) => s + result.earnedPoints);
    setEarnedPiece(null);
    setQIndex((i) => i + 1);
  }

  function restart() {
    startedAtRef.current = Date.now();
    setGrid(createEmptyBlocksGrid());
    setQIndex(0);
    setScore(0);
    setSolvedCount(0);
    setEarnedPiece(null);
    setFinished(false);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <StudyHeader
        setId={setId}
        setTitle={setTitle}
        activeMode="blocks"
        completedCount={solvedCount}
        totalCount={Math.max(cards.length, solvedCount)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-elevated px-5 py-3">
        <div className="flex items-center gap-3 tabular-nums">
          <span className="text-xl font-extrabold text-accent">{score} Puan</span>
          <Badge variant="default">{solvedCount} Blok Kazanıldı</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
          {!finished && solvedCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void endAndSave(score, solvedCount)}
            >
              <Flag className="h-4 w-4 text-accent" />
              Skoru Kaydet & Bitir
            </Button>
          ) : null}
        </div>
      </div>

      {finished ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 bg-surface-elevated p-8 text-center">
            <Grid2x2 className="mx-auto h-10 w-10 text-accent" />
            <h2 className="text-2xl font-extrabold text-ink">Bloklar Turu Tamamlandı!</h2>
            <p className="text-sm text-ink-muted">
              Toplam Puan: <strong className="tabular-nums text-accent">{score}</strong>
            </p>
            <Button variant="primary" onClick={restart}>
              <RotateCcw className="h-4 w-4" />
              {tr.games.playAgainBtn}
            </Button>
          </Card>
          <LeaderboardCard entries={leaderboard} />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
                6x6 Bulmaca Izgarası
              </h3>
              {earnedPiece ? (
                <Badge variant="accent">Yerleştirilecek: {earnedPiece.name}</Badge>
              ) : (
                <Badge variant="default">Önce soruyu yanıtla</Badge>
              )}
            </div>

            <div className="mx-auto grid max-w-xs grid-cols-6 gap-1.5">
              {grid.map((row, rIdx) =>
                row.map((filled, cIdx) => {
                  const canDrop = earnedPiece
                    ? canPlaceBlockPiece(grid, earnedPiece, rIdx, cIdx)
                    : false;
                  return (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      aria-label={`Hücre ${rIdx + 1},${cIdx + 1}`}
                      disabled={!earnedPiece}
                      onClick={() => handleCellClick(rIdx, cIdx)}
                      className={cn(
                        "aspect-square min-h-[44px] rounded-lg border transition-colors",
                        filled
                          ? "border-accent bg-accent shadow-glow"
                          : canDrop
                            ? "border-status-easy/60 bg-surface-elevated hover:bg-status-easy/30"
                            : "border-line bg-surface-elevated",
                      )}
                    />
                  );
                }),
              )}
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              {earnedPiece
                ? "Harika! Soldaki ızgarada yeşil kenarlı bir hücreye tıklayarak bloğu yerleştir."
                : "Blok kazanmak için doğru terimi seç:"}
            </p>
            <p className="text-lg font-bold text-ink">{currentCard.definition}</p>

            <div className="grid gap-2.5">
              {choices.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(earnedPiece)}
                  onClick={() => handleAnswer(opt)}
                  className="min-h-[48px] rounded-xl border border-line bg-surface-elevated px-4 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-card-hover disabled:opacity-40"
                >
                  {opt}
                </button>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

