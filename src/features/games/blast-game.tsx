"use client";

import * as React from "react";
import { Heart, Pause, Play, Rocket, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import type { GameCardItem } from "@/features/games/engine";
import { playMatchErrorTone, playMatchSuccessTone } from "@/features/games/sound-fx";
import { saveGameScoreAction } from "@/features/games/actions";
import type { LeaderboardEntry } from "@/features/games/service";
import { StudyHeader } from "@/features/study/study-header";
import { LeaderboardCard } from "@/features/games/leaderboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface BlastGameProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  cards: GameCardItem[];
  initialLeaderboard: LeaderboardEntry[];
}

const EMPTY_GAME_CARD: GameCardItem = { id: "empty", term: "", definition: "" };

function buildWaveOptions(target: GameCardItem, allCards: readonly GameCardItem[]): string[] {
  const targetNorm = target.definition.trim().toLowerCase();
  const others = Array.from(
    new Set(
      allCards
        .filter(
          (c) => c.id !== target.id && c.definition.trim().toLowerCase() !== targetNorm,
        )
        .map((c) => c.definition),
    ),
  );
  others.sort(() => Math.random() - 0.5);
  const opts = [target.definition, ...others.slice(0, 3)];
  return opts.sort(() => Math.random() - 0.5);
}

export default function BlastGame({
  setId,
  setTitle,
  isAuthenticated,
  cards,
  initialLeaderboard,
}: BlastGameProps) {
  const [waveIndex, setWaveIndex] = React.useState(0);
  const [lives, setLives] = React.useState(3);
  const [score, setScore] = React.useState(0);
  const [combo, setCombo] = React.useState(0);
  const [hitsCount, setHitsCount] = React.useState(0);
  const [timeLeftMs, setTimeLeftMs] = React.useState(45_000);
  const [paused, setPaused] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const [gameOver, setGameOver] = React.useState(false);
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardEntry[]>(initialLeaderboard);
  const startedAtRef = React.useRef<number>(Date.now());
  const submittedRef = React.useRef(false);

  const currentTarget = cards[waveIndex % Math.max(1, cards.length)] ?? EMPTY_GAME_CARD;
  const options = React.useMemo(
    () => (cards.length > 0 ? buildWaveOptions(currentTarget, cards) : []),
    [currentTarget, cards],
  );

  const finishGame = React.useCallback(
    async (finalScore: number, finalHits: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setGameOver(true);

      if (!isAuthenticated || finalHits < 1) return;
      const elapsed = Math.max(finalHits * 450 + 1500, Date.now() - startedAtRef.current);
      const res = await saveGameScoreAction({
        setId,
        mode: "BLAST",
        score: finalScore,
        durationMs: elapsed,
        matchedCount: finalHits,
      });
      if (res.ok && res.data?.leaderboard) {
        setLeaderboard(res.data.leaderboard);
      }
    },
    [isAuthenticated, setId],
  );

  React.useEffect(() => {
    if (paused || gameOver) return;
    const timer = window.setInterval(() => {
      setTimeLeftMs((prev) => Math.max(0, prev - 200));
    }, 200);
    return () => window.clearInterval(timer);
  }, [paused, gameOver]);

  React.useEffect(() => {
    if (timeLeftMs <= 0 && !gameOver) {
      void finishGame(score, hitsCount);
    }
  }, [timeLeftMs, gameOver, score, hitsCount, finishGame]);

  const handleShoot = React.useCallback(
    (chosenDef: string) => {
      if (paused || gameOver) return;
      if (chosenDef === currentTarget.definition) {
        playMatchSuccessTone(muted);
        const nextCombo = combo + 1;
        const gained = 100 + Math.min(4, nextCombo) * 25;
        const nextScore = score + gained;
        const nextHits = hitsCount + 1;
        setCombo(nextCombo);
        setScore(nextScore);
        setHitsCount(nextHits);
        setWaveIndex((w) => w + 1);
      } else {
        playMatchErrorTone(muted);
        setCombo(0);
        const nextLives = lives - 1;
        setLives(nextLives);
        if (nextLives <= 0) {
          void finishGame(score, hitsCount);
        } else {
          setWaveIndex((w) => w + 1);
        }
      }
    },
    [paused, gameOver, currentTarget, muted, combo, score, hitsCount, lives, finishGame],
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "p") {
        setPaused((p) => !p);
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = options[idx];
        if (opt) handleShoot(opt);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, handleShoot]);

  function restart() {
    submittedRef.current = false;
    startedAtRef.current = Date.now();
    setWaveIndex(0);
    setLives(3);
    setScore(0);
    setCombo(0);
    setHitsCount(0);
    setTimeLeftMs(45_000);
    setPaused(false);
    setGameOver(false);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <StudyHeader
        setId={setId}
        setTitle={setTitle}
        activeMode="blast"
        completedCount={hitsCount}
        totalCount={Math.max(cards.length, hitsCount)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-elevated px-5 py-3">
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="text-xl font-extrabold text-accent">{score} Puan</span>
          <Badge variant="accent">Kombo x{combo + 1}</Badge>
          <span className="text-sm font-bold text-ink">{(timeLeftMs / 1000).toFixed(1)} sn</span>
          <div className="flex items-center gap-1" aria-label={`${lives} can kaldı`}>
            {Array.from({ length: 3 }).map((_, idx) => (
              <Heart
                key={idx}
                className={cn(
                  "h-4 w-4",
                  idx < lives ? "fill-status-repeat text-status-repeat" : "text-ink-muted/30",
                )}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
          {!gameOver ? (
            <Button variant="secondary" size="sm" onClick={() => setPaused((p) => !p)}>
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {paused ? tr.games.resumeBtn : tr.games.pauseBtn}
            </Button>
          ) : null}
        </div>
      </div>

      {gameOver ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 bg-surface-elevated p-8 text-center">
            <Rocket className="mx-auto h-10 w-10 text-accent" />
            <h2 className="text-2xl font-extrabold text-ink">Blast Turu Bitti!</h2>
            <p className="text-sm text-ink-muted">
              Toplam Puan: <strong className="tabular-nums text-accent">{score}</strong> • İsabet:{" "}
              <strong className="tabular-nums text-ink">{hitsCount}</strong>
            </p>
            <Button variant="primary" onClick={restart}>
              <RotateCcw className="h-4 w-4" />
              {tr.games.playAgainBtn}
            </Button>
          </Card>
          <LeaderboardCard entries={leaderboard} />
        </div>
      ) : paused ? (
        <Card className="p-12 text-center">
          <h2 className="text-xl font-bold">Blast Duraklatıldı</h2>
          <Button variant="primary" className="mt-4" onClick={() => setPaused(false)}>
            {tr.games.resumeBtn}
          </Button>
        </Card>
      ) : (
        <Card className="space-y-6 bg-surface p-6 sm:p-8">
          <div className="rounded-2xl border border-accent/40 bg-surface-elevated p-5 text-center shadow-glow">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">Hedef Terim</p>
            <p className="mt-1 text-2xl font-extrabold text-ink sm:text-3xl">
              {currentTarget.term}
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            {options.map((opt, idx) => (
              <button
                key={`${waveIndex}-${opt}`}
                type="button"
                onClick={() => handleShoot(opt)}
                className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-line bg-card p-4 text-left text-sm font-semibold text-ink transition-transform hover:scale-[1.01] hover:border-accent hover:bg-card-hover"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-xs font-extrabold tabular-nums text-accent">
                  {idx + 1}
                </span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-ink-muted">
            İpucu: Klavyeden 1–4 tuşlarıyla hedefleri anında vurabilirsiniz.
          </p>
        </Card>
      )}
    </div>
  );
}

