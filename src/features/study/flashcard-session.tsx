"use client";
import { Evidence } from "@/features/notebook-studio/evidence";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Lightbulb, RotateCcw, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import { calculateSm2, previewSm2Intervals, type Sm2Rating } from "@/lib/sm2";
import { useSpeechSynthesis } from "@/hooks/use-speech-synthesis";
import type { StudyCardItem } from "@/features/study/service";
import { rateStudyCardAction } from "@/features/study/actions";
import { StudyHeader } from "@/features/study/study-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";

interface FlashcardSessionProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  initialCards: StudyCardItem[];
  onlyScheduled?: boolean;
}

export function FlashcardSession({
  setId,
  setTitle,
  isAuthenticated,
  initialCards,
  onlyScheduled = false,
}: FlashcardSessionProps) {
  const router = useRouter();
  const { notify } = useToast();
  const { supported: ttsSupported, speaking, speak, stop } = useSpeechSynthesis();

  const [earned, setEarned] = React.useState(0);
  const [deck, setDeck] = React.useState<StudyCardItem[]>(initialCards);
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const [definitionFirst, setDefinitionFirst] = React.useState(false);
  const [dueOnly, setDueOnly] = React.useState(onlyScheduled);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [completedSession, setCompletedSession] = React.useState(false);
  const [liveStatus, setLiveStatus] = React.useState("");
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [, startTransition] = React.useTransition();

  const [dueIds, setDueIds] = React.useState(
    () =>
      new Set(
        initialCards
          .filter((c) => c.sm2.isDue && (!onlyScheduled || c.sm2.nextReviewAt))
          .map((c) => c.id),
      ),
  );

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const listener = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const activeCards = React.useMemo(
    () => (dueOnly ? deck.filter((c) => dueIds.has(c.id)) : deck),
    [deck, dueOnly, dueIds],
  );

  const safeIndex = Math.min(index, Math.max(0, activeCards.length - 1));
  const currentCard = activeCards[safeIndex];

  const frontText = currentCard
    ? definitionFirst
      ? currentCard.definition
      : currentCard.term
    : "";
  const backText = currentCard ? (definitionFirst ? currentCard.term : currentCard.definition) : "";
  const visibleText = flipped ? backText : frontText;

  const intervals = React.useMemo(() => previewSm2Intervals(currentCard?.sm2), [currentCard?.sm2]);

  const handleSpeak = React.useCallback(() => {
    if (!visibleText) return;
    const ok = speak(visibleText);
    if (!ok) {
      notify(tr.study.ttsUnsupported, "info");
    }
  }, [visibleText, speak, notify]);

  const advanceNext = React.useCallback(
    (totalLen: number) => {
      stop();
      setFlipped(false);
      setShowHint(false);
      if (safeIndex + 1 >= totalLen) {
        setCompletedSession(true);
      } else {
        setIndex(safeIndex + 1);
      }
    },
    [safeIndex, stop],
  );

  const handleRate = React.useCallback(
    (rating: Sm2Rating) => {
      if (!currentCard || completedSession) return;
      const targetCard = currentCard;
      const totalLen = activeCards.length;
      const ratingNames = [
        tr.study.ratings.repeat,
        tr.study.ratings.hard,
        tr.study.ratings.okay,
        tr.study.ratings.easy,
      ];
      setLiveStatus(`${targetCard.term}: ${ratingNames[rating]} (${intervals[rating]})`);
      advanceNext(totalLen);

      const nextLocal = calculateSm2(targetCard.sm2, rating);
      setDeck((prev) =>
        prev.map((c) =>
          c.id === targetCard.id
            ? {
                ...c,
                sm2: {
                  easeFactor: nextLocal.easeFactor,
                  intervalDays: nextLocal.intervalDays,
                  repetitions: nextLocal.repetitions,
                  nextReviewAt: nextLocal.nextReviewAt.toISOString(),
                  lastRating: rating,
                  isDue: false,
                },
              }
            : c,
        ),
      );

      if (!isAuthenticated) return;

      startTransition(async () => {
        const res = await rateStudyCardAction({
          eventId: crypto.randomUUID(),
          cardId: targetCard.id,
          rating,
        }).catch(() => ({
          ok: false,
          error: "Bağlantı kesildi. Kaydı kontrol edin.",
        }));

        if (res.ok) setEarned((value) => value + 5);
        if (!res.ok) {
          setDeck((prev) =>
            prev.map((c) =>
              c.id === targetCard.id && c.sm2.nextReviewAt === nextLocal.nextReviewAt.toISOString()
                ? targetCard
                : c,
            ),
          );
          setCompletedSession(false);
          setIndex(safeIndex);
          notify(res.error ?? "SM-2 puanı kaydedilemedi.", "error");
        }
      });
    },
    [
      currentCard,
      safeIndex,
      completedSession,
      activeCards.length,
      intervals,
      advanceNext,
      isAuthenticated,

      notify,
    ],
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((prev) => !prev);
      } else if (e.key === "1") {
        e.preventDefault();
        handleRate(0);
      } else if (e.key === "2") {
        e.preventDefault();
        handleRate(1);
      } else if (e.key === "3") {
        e.preventDefault();
        handleRate(2);
      } else if (e.key === "4") {
        e.preventDefault();
        handleRate(3);
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSpeak();
      } else if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        setShowHint((prev) => !prev);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stop();
        setFlipped(false);
        setShowHint(false);
        setIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        advanceNext(activeCards.length);
      } else if (e.key === "Escape") {
        e.preventDefault();
        router.push(`/sets/${setId}`);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, handleRate, handleSpeak, advanceNext, activeCards.length, router, setId, stop]);

  const ratingButtons: Array<{ rating: Sm2Rating; label: string; borderHover: string }> = [
    { rating: 0, label: tr.study.ratings.repeat, borderHover: "hover:border-status-repeat" },
    { rating: 1, label: tr.study.ratings.hard, borderHover: "hover:border-status-warn" },
    { rating: 2, label: tr.study.ratings.okay, borderHover: "hover:border-accent" },
    { rating: 3, label: tr.study.ratings.easy, borderHover: "hover:border-status-easy" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <StudyHeader
        setId={setId}
        setTitle={setTitle}
        activeMode="flashcards"
        completedCount={completedSession ? activeCards.length : safeIndex}
        totalCount={activeCards.length}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div aria-live="polite" className="sr-only">
        {liveStatus}
      </div>

      {!isAuthenticated ? (
        <p className="rounded-xl border border-line bg-surface-elevated px-4 py-2 text-center text-xs text-ink-muted">
          {tr.study.loginToSaveNotice}
        </p>
      ) : null}

      {activeCards.length === 0 ? (
        <Card className="p-10 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-status-easy" />
          <h2 className="mt-3 text-xl font-extrabold">Tekrar zamanı gelen kart kalmadı!</h2>
          <Button variant="primary" className="mt-5" onClick={() => setDueOnly(false)}>
            Tüm Kartları Göster
          </Button>
        </Card>
      ) : completedSession ? (
        <Card className="space-y-5 bg-surface-elevated p-10 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-status-easy" />
          <div>
            <h2 className="text-2xl font-extrabold text-ink">{tr.study.sessionDoneTitle}</h2>
            <p className="mt-1 text-sm text-ink-muted">{tr.study.sessionDoneSubtitle}</p>
            {isAuthenticated && (
              <Link
                href="/progress"
                className="mt-3 inline-flex rounded-full bg-status-easy/10 px-4 py-2 text-sm font-bold text-status-easy"
                aria-live="polite"
              >
                +{earned} XP · Gelişimimi gör
              </Link>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setIndex(0);
                setFlipped(false);
                setCompletedSession(false);
              }}
            >
              <RotateCcw className="h-4 w-4" />
              {tr.study.restartSession}
            </Button>
            <Link href={`/sets/${setId}/learn`}>
              <Button variant="primary">{tr.study.switchToLearn}</Button>
            </Link>
            <Link href={`/sets/${setId}`}>
              <Button variant="ghost">{tr.study.backToSet}</Button>
            </Link>
          </div>
        </Card>
      ) : currentCard ? (
        <>
          <div className="[perspective:1200px]">
            <div
              role="button"
              tabIndex={0}
              aria-label="Bilgi kartını çevirmek için tıklayın veya Space tuşuna basın"
              onClick={() => setFlipped((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setFlipped((prev) => !prev);
              }}
              style={
                reducedMotion
                  ? undefined
                  : {
                      transformStyle: "preserve-3d",
                      transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    }
              }
              className="relative min-h-[360px] w-full cursor-pointer rounded-2xl border border-line bg-card shadow-card transition-transform duration-500 sm:min-h-[410px]"
            >
              {/* Ön Yüz — backface-visibility + çapraz tarayıcı opaklık yedeği (Firefox/Zen uyumlu) */}
              <div
                data-card-face="front"
                aria-hidden={flipped}
                style={
                  reducedMotion
                    ? undefined
                    : {
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(0deg)",
                        opacity: flipped ? 0 : 1,
                        transition: "opacity 0s linear 250ms",
                      }
                }
                className={cn(
                  "absolute inset-0 flex flex-col justify-between p-6 sm:p-8",
                  flipped && "pointer-events-none",
                  reducedMotion && flipped && "opacity-0",
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      {definitionFirst ? tr.study.frontSideDef : tr.study.frontSideTerm}
                    </span>
                    {currentCard.hint ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowHint((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-surface-elevated px-2.5 py-1 text-xs font-medium text-accent hover:bg-surface"
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        {showHint ? currentCard.hint : tr.study.showHint}
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={tr.study.speakLabel}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeak();
                    }}
                    className={cn(
                      "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink",
                      speaking && !flipped && "text-accent",
                    )}
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
                <div className="my-auto py-6 text-center">
                  <p className="text-2xl font-semibold leading-relaxed text-ink sm:text-3xl">
                    {frontText}
                  </p>
                </div>
                <p className="text-center text-xs text-ink-muted">Çevirmek için tıklayın (Space)</p>
              </div>

              {/* Arka Yüz — backface-visibility + çapraz tarayıcı opaklık yedeği (Firefox/Zen uyumlu) */}
              <div
                data-card-face="back"
                aria-hidden={!flipped}
                style={
                  reducedMotion
                    ? undefined
                    : {
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                        transform: "rotateY(180deg)",
                        opacity: flipped ? 1 : 0,
                        transition: "opacity 0s linear 250ms",
                      }
                }
                className={cn(
                  "absolute inset-0 flex flex-col justify-between p-6 sm:p-8",
                  !flipped && "pointer-events-none",
                  reducedMotion && !flipped && "opacity-0",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                    {definitionFirst ? tr.study.frontSideTerm : tr.study.frontSideDef}
                  </span>
                  <button
                    type="button"
                    aria-label={tr.study.speakLabel}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeak();
                    }}
                    className={cn(
                      "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink",
                      speaking && flipped && "text-accent",
                    )}
                  >
                    <Volume2 className="h-5 w-5" />
                  </button>
                </div>
                <div className="my-auto py-6 text-center">
                  <p className="text-xl font-semibold leading-relaxed text-ink sm:text-2xl">
                    {backText}
                  </p>
                </div>
                <p className="text-center text-xs text-ink-muted">
                  Aşağıdan hatırlama zorluğunu seçin (1–4)
                </p>
              </div>
            </div>
          </div>

          {flipped && currentCard.evidence && (
            <div className="mx-auto max-w-xl">
              <Evidence proof={currentCard.evidence} />
            </div>
          )}
          {/* 4 Kademeli SM-2 Aralıklı Tekrar Derecelendirme Çubuğu (Referans Görsel 2) */}
          <div className="mx-auto max-w-xl space-y-2">
            <div className="grid grid-cols-4 overflow-hidden rounded-full border border-line bg-card shadow-card">
              {ratingButtons.map((btn, idx) => (
                <button
                  key={btn.rating}
                  type="button"
                  onClick={() => handleRate(btn.rating)}
                  className={cn(
                    "min-h-[48px] px-3 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-card-hover",
                    idx > 0 && "border-l border-line",
                    btn.borderHover,
                  )}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 text-center text-xs font-semibold tabular-nums text-ink-muted">
              <span>{intervals[0]}</span>
              <span>{intervals[1]}</span>
              <span>{intervals[2]}</span>
              <span>{intervals[3]}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={safeIndex === 0}
              onClick={() => {
                stop();
                setFlipped(false);
                setShowHint(false);
                setIndex((prev) => Math.max(0, prev - 1));
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Önceki
            </Button>
            <p className="hidden text-center text-[11px] text-ink-muted md:block">
              {tr.study.shortcutsLegend}
            </p>
            <Button variant="ghost" size="sm" onClick={() => advanceNext(activeCards.length)}>
              Sonraki
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </>
      ) : null}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen} title={tr.study.settingsTitle}>
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3">
            <span className="text-sm font-medium">Önce Tanımı Göster</span>
            <Switch
              checked={definitionFirst}
              onCheckedChange={(v) => {
                setDefinitionFirst(v);
                setFlipped(false);
              }}
              label="Önce Tanımı Göster"
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3">
            <span className="text-sm font-medium">{tr.study.dueFilterOnly}</span>
            <Switch
              checked={dueOnly}
              onCheckedChange={(v) => {
                if (v)
                  setDueIds(
                    new Set(
                      deck
                        .filter(
                          (c) =>
                            !c.sm2.nextReviewAt || Date.parse(c.sm2.nextReviewAt) <= Date.now(),
                        )
                        .map((c) => c.id),
                    ),
                  );
                setDueOnly(v);
                setFlipped(false);
                setShowHint(false);
                setIndex(0);
                setCompletedSession(false);
              }}
              label={tr.study.dueFilterOnly}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3">
            <span className="text-sm font-medium">
              TTS Ses Desteği: {ttsSupported ? "Aktif" : "Desteklenmiyor"}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setDeck((prev) => [...prev].sort(() => Math.random() - 0.5));
                setIndex(0);
                setFlipped(false);
                setSettingsOpen(false);
              }}
            >
              {tr.study.shuffleCards}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
