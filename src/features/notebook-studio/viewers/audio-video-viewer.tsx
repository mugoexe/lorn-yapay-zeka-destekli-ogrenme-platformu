"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, Pause, Play, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  StudioAudioOverviewOutput,
  StudioVideoOverviewOutput,
} from "@/server/ai/schemas/studio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PLAYBACK_RATES = [1, 1.25, 1.5] as const;

export function AudioOverviewPlayer({ data }: { data: StudioAudioOverviewOutput }) {
  const [playing, setPlaying] = React.useState(false);
  const [activeTurn, setActiveTurn] = React.useState(0);
  const [rate, setRate] = React.useState<(typeof PLAYBACK_RATES)[number]>(1);
  const playingRef = React.useRef(false);

  const stopPlayback = React.useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  React.useEffect(() => stopPlayback, [stopPlayback]);

  function speakTurnAt(index: number, currentRate: number) {
    const turn = data.turns[index];
    if (!turn || typeof window === "undefined" || !("speechSynthesis" in window)) {
      stopPlayback();
      return;
    }

    setActiveTurn(index);
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(turn.text);
    utter.lang = "tr-TR";
    utter.rate = currentRate;
    utter.pitch = turn.speaker === "ANLATICI" ? 0.95 : 1.12;
    utter.onend = () => {
      if (!playingRef.current) return;
      if (index + 1 < data.turns.length) {
        speakTurnAt(index + 1, currentRate);
      } else {
        stopPlayback();
      }
    };
    utter.onerror = () => stopPlayback();
    window.speechSynthesis.speak(utter);
  }

  function handlePlayPause() {
    if (playing) {
      stopPlayback();
      return;
    }
    playingRef.current = true;
    setPlaying(true);
    speakTurnAt(activeTurn, rate);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-canvas p-4">
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={handlePlayPause}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? "Duraklat" : "Sesli Özeti Dinle"}
          </Button>
          {playing ? (
            <Button variant="ghost" size="sm" onClick={stopPlayback}>
              <Square className="h-4 w-4" />
              Durdur
            </Button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {PLAYBACK_RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRate(r);
                if (playing) {
                  speakTurnAt(activeTurn, r);
                }
              }}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-bold tabular-nums",
                rate === r ? "bg-accent text-ink-on" : "bg-card text-ink-muted hover:text-ink",
              )}
            >
              {r}x
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[52vh] space-y-2.5 overflow-y-auto pr-1">
        {data.turns.map((turn, idx) => {
          const isCurrent = idx === activeTurn;
          return (
            <div
              key={idx}
              onClick={() => setActiveTurn(idx)}
              className={cn(
                "cursor-pointer rounded-xl border p-3.5 text-xs transition-colors",
                isCurrent
                  ? "border-accent bg-accent-subtle text-ink"
                  : "border-line bg-card text-ink/90 hover:bg-card-hover",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="font-extrabold text-accent">
                  {turn.speaker === "ANLATICI" ? "🎙️ Anlatıcı" : "🎓 Öğrenci"}
                </span>
                <span className="text-[10px] text-ink-muted">{turn.sourceRef}</span>
              </div>
              <p className="leading-relaxed">{turn.text}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function VideoOverviewPlayer({ data }: { data: StudioVideoOverviewOutput }) {
  const [sceneIdx, setSceneIdx] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [rate, setRate] = React.useState<(typeof PLAYBACK_RATES)[number]>(1);
  const playingRef = React.useRef(false);

  const scene = data.scenes[sceneIdx] ?? data.scenes[0]!;

  const stopNarration = React.useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  React.useEffect(() => stopNarration, [stopNarration]);

  function narrateScene(idx: number, currentRate: number) {
    const target = data.scenes[idx];
    if (!target) {
      stopNarration();
      return;
    }
    setSceneIdx(idx);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(target.narration);
    utter.lang = "tr-TR";
    utter.rate = currentRate;
    utter.onend = () => {
      if (!playingRef.current) return;
      if (idx + 1 < data.scenes.length) {
        narrateScene(idx + 1, currentRate);
      } else {
        stopNarration();
      }
    };
    window.speechSynthesis.speak(utter);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-accent/40 bg-canvas p-6 shadow-card">
        <div className="flex items-center justify-between">
          <Badge variant="accent">{scene.visualBadge}</Badge>
          <span className="text-xs font-bold tabular-nums text-ink-muted">
            Sahne {sceneIdx + 1} / {data.scenes.length}
          </span>
        </div>
        <h3 className="mt-4 text-xl font-extrabold text-ink sm:text-2xl">{scene.headline}</h3>
        <p className="mt-3 rounded-xl border border-line bg-surface-elevated p-4 text-sm leading-relaxed text-ink">
          {scene.keyTakeaway}
        </p>
        <p className="mt-3 text-xs italic text-ink-muted">Anlatım: &ldquo;{scene.narration}&rdquo;</p>
        <p className="mt-2 text-[11px] text-accent">Kaynak: {scene.sourceRef}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={sceneIdx === 0}
            onClick={() => {
              stopNarration();
              setSceneIdx((i) => Math.max(0, i - 1));
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            Önceki
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              if (playing) {
                stopNarration();
              } else {
                playingRef.current = true;
                setPlaying(true);
                narrateScene(sceneIdx, rate);
              }
            }}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? "Duraklat" : "Oynat"}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={sceneIdx >= data.scenes.length - 1}
            onClick={() => {
              stopNarration();
              setSceneIdx((i) => Math.min(data.scenes.length - 1, i + 1));
            }}
          >
            Sonraki
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-1">
          {PLAYBACK_RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRate(r)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-bold tabular-nums",
                rate === r ? "bg-accent text-ink-on" : "bg-card text-ink-muted",
              )}
            >
              {r}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default AudioOverviewPlayer;

