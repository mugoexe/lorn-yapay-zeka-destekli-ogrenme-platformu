"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import {
  buildMatchTiles,
  computeMatchScore,
  type GameCardItem,
  type MatchTile,
} from "@/features/games/engine";
import { playMatchErrorTone, playMatchSuccessTone } from "@/features/games/sound-fx";
import { saveGameScoreAction } from "@/features/games/actions";
import type { LeaderboardEntry } from "@/features/games/service";
import { StudyHeader } from "@/features/study/study-header";
import { LeaderboardCard } from "@/features/games/leaderboard-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface MatchGameProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  cards: GameCardItem[];
  initialLeaderboard: LeaderboardEntry[];
}

export default function MatchGame({
  setId,
  setTitle,
  isAuthenticated,
  cards,
  initialLeaderboard,
}: MatchGameProps) {
  const [tiles, setTiles] = React.useState<MatchTile[]>(() => buildMatchTiles(cards, 6));
  const [clearedIds, setClearedIds] = React.useState<Set<string>>(() => new Set());
  const [selectedTile, setSelectedTile] = React.useState<MatchTile | null>(null);
  const [wrongPair, setWrongPair] = React.useState<[string, string] | null>(null);
  const [elapsedMs, setElapsedMs] = React.useState(0);
  const [penaltyMs, setPenaltyMs] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const [finishedScore, setFinishedScore] = React.useState<number | null>(null);
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardEntry[]>(initialLeaderboard);

  const pairCount = Math.max(1, Math.floor(tiles.length / 2));
  const isFinished = clearedIds.size >= pairCount;
  const wrongTimeoutRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (paused || isFinished) return;
    const started = performance.now() - elapsedMs;
    const intervalId = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - started));
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [paused, isFinished, elapsedMs]);

  React.useEffect(() => {
    return () => {
      if (wrongTimeoutRef.current !== null) {
        window.clearTimeout(wrongTimeoutRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "p") {
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function finalizeRound(rawDurationMs: number) {
    const totalMs = Math.max(pairCount * 400 + 1200, rawDurationMs + penaltyMs);
    const score = computeMatchScore(pairCount, totalMs);
    setFinishedScore(score);

    if (!isAuthenticated) return;
    const res = await saveGameScoreAction({
      setId,
      mode: "MATCH",
      score,
      durationMs: totalMs,
      matchedCount: pairCount,
    });
    if (res.ok && res.data?.leaderboard) {
      setLeaderboard(res.data.leaderboard);
    }
  }

  function handleTileClick(tile: MatchTile) {
    if (paused || isFinished || clearedIds.has(tile.cardId) || wrongPair) return;

    if (!selectedTile) {
      setSelectedTile(tile);
      return;
    }

    if (selectedTile.tileId === tile.tileId) {
      setSelectedTile(null);
      return;
    }

    if (selectedTile.cardId === tile.cardId && selectedTile.kind !== tile.kind) {
      playMatchSuccessTone(muted);
      const nextCleared = new Set(clearedIds);
      nextCleared.add(tile.cardId);
      setClearedIds(nextCleared);
      setSelectedTile(null);

      if (nextCleared.size >= pairCount) {
        void finalizeRound(elapsedMs);
      }
      return;
    }

    playMatchErrorTone(muted);
    setPenaltyMs((p) => p + 1000);
    setWrongPair([selectedTile.tileId, tile.tileId]);
    setSelectedTile(null);
    wrongTimeoutRef.current = window.setTimeout(() => {
      setWrongPair(null);
    }, 450);
  }

  function resetRound() {
    setTiles(buildMatchTiles(cards, 6));
    setClearedIds(new Set());
    setSelectedTile(null);
    setWrongPair(null);
    setElapsedMs(0);
    setPenaltyMs(0);
    setPaused(false);
    setFinishedScore(null);
  }

  const displaySeconds = ((elapsedMs + penaltyMs) / 1000).toFixed(1);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <StudyHeader
        setId={setId}
        setTitle={setTitle}
        activeMode="match"
        completedCount={clearedIds.size}
        totalCount={pairCount}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-elevated px-5 py-3">
        <div className="flex items-center gap-4">
          <span className="text-2xl font-extrabold tabular-nums text-accent">
            {displaySeconds} sn
          </span>
          {wrongPair ? (
            <span className="text-xs font-bold text-status-repeat">{tr.games.penaltyNotice}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {muted ? tr.games.soundOff : tr.games.soundOn}
          </Button>
          {!isFinished ? (
            <Button variant="secondary" size="sm" onClick={() => setPaused((p) => !p)}>
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {paused ? tr.games.resumeBtn : tr.games.pauseBtn}
            </Button>
          ) : null}
        </div>
      </div>

      {isFinished ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 bg-surface-elevated p-8 text-center">
            <h2 className="text-2xl font-extrabold text-ink">Tebrikler! Tur Tamamlandı</h2>
            <p className="text-sm text-ink-muted">
              Süre: <strong className="tabular-nums text-ink">{displaySeconds} sn</strong> • Puan:{" "}
              <strong className="tabular-nums text-accent">{finishedScore ?? 0}</strong>
            </p>
            <Button variant="primary" onClick={resetRound}>
              <RotateCcw className="h-4 w-4" />
              {tr.games.playAgainBtn}
            </Button>
          </Card>
          <LeaderboardCard entries={leaderboard} />
        </div>
      ) : paused ? (
        <Card className="p-12 text-center">
          <h2 className="text-xl font-bold">Oyun Duraklatıldı</h2>
          <Button variant="primary" className="mt-4" onClick={() => setPaused(false)}>
            {tr.games.resumeBtn}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {tiles.map((tile) => {
            const isCleared = clearedIds.has(tile.cardId);
            const isSelected = selectedTile?.tileId === tile.tileId;
            const isWrong =
              wrongPair?.[0] === tile.tileId || wrongPair?.[1] === tile.tileId;

            if (isCleared) {
              return (
                <div
                  key={tile.tileId}
                  aria-hidden="true"
                  className="min-h-[110px] rounded-2xl border border-dashed border-status-easy/30 bg-status-easy/5"
                />
              );
            }

            return (
              <button
                key={tile.tileId}
                type="button"
                onClick={() => handleTileClick(tile)}
                className={cn(
                  "flex min-h-[110px] items-center justify-center rounded-2xl border p-4 text-center text-sm font-semibold transition-all",
                  isWrong
                    ? "border-status-repeat bg-status-repeat/20 text-status-repeat"
                    : isSelected
                      ? "border-accent bg-accent-subtle text-ink shadow-glow"
                      : "border-line bg-card text-ink hover:bg-card-hover",
                )}
              >
                <span className="line-clamp-4">{tile.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

