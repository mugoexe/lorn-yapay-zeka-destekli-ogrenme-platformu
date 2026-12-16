"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, RotateCcw, Sparkles, Volume2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import { useSpeechSynthesis } from "@/hooks/use-speech-synthesis";
import type { StudyCardItem } from "@/features/study/service";
import { rateStudyCardAction } from "@/features/study/actions";
import {
  buildLearnChoices,
  isWrittenAnswerCorrect,
  sortCardsByWeakness,
} from "@/features/study/learn-engine";
import { StudyHeader } from "@/features/study/study-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface LearnSessionProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  initialCards: StudyCardItem[];
}

export function LearnSession({
  setId,
  setTitle,
  isAuthenticated,
  initialCards,
}: LearnSessionProps) {
  const { speak } = useSpeechSynthesis();
  const [, startTransition] = React.useTransition();

  const orderedInitial = React.useMemo(() => sortCardsByWeakness(initialCards), [initialCards]);
  const [queue, setQueue] = React.useState<StudyCardItem[]>(orderedInitial);
  const [stages, setStages] = React.useState<Record<string, number>>({});
  const [mistakes, setMistakes] = React.useState<Record<string, number>>({});
  const [writtenInput, setWrittenInput] = React.useState("");
  const [feedback, setFeedback] = React.useState<{
    correct: boolean;
    expected: string;
  } | null>(null);
  const [totalAttempts, setTotalAttempts] = React.useState(0);
  const [correctAttempts, setCorrectAttempts] = React.useState(0);

  const [roundSalt, setRoundSalt] = React.useState(0);
  const currentCard = queue[0];
  const currentStage = currentCard ? (stages[currentCard.id] ?? 0) : 0;
  const currentMistakeCount = currentCard ? (mistakes[currentCard.id] ?? 0) : 0;
  const isWrittenStep = currentStage >= 1 || initialCards.length < 2;

  const choices = React.useMemo(
    () =>
      currentCard && !isWrittenStep
        ? buildLearnChoices(currentCard, initialCards, 4, roundSalt + currentMistakeCount)
        : [],
    [currentCard, isWrittenStep, initialCards, roundSalt, currentMistakeCount],
  );

  const masteredCount = React.useMemo(
    () => initialCards.filter((c) => (stages[c.id] ?? 0) >= 2).length,
    [initialCards, stages],
  );

  function submitEvaluation(isCorrect: boolean) {
    if (!currentCard || feedback) return;
    setTotalAttempts((n) => n + 1);
    if (isCorrect) {
      setCorrectAttempts((n) => n + 1);
    } else {
      setMistakes((prev) => ({ ...prev, [currentCard.id]: (prev[currentCard.id] ?? 0) + 1 }));
    }

    setFeedback({ correct: isCorrect, expected: currentCard.term });

    if (isAuthenticated) {
      const hadMistake = (mistakes[currentCard.id] ?? 0) > 0 || !isCorrect;
      const nextStage = isCorrect ? (isWrittenStep ? 2 : 1) : 0;
      if (!isCorrect || nextStage >= 2) {
        const rating = !isCorrect ? 0 : hadMistake ? 2 : 3;
        startTransition(async () => {
          await rateStudyCardAction({ cardId: currentCard.id, rating });
        });
      }
    }
  }

  function advanceQueue() {
    if (!currentCard || !feedback) return;
    const wasCorrect = feedback.correct;
    const nextStage = wasCorrect ? (isWrittenStep ? 2 : 1) : 0;

    setStages((prev) => ({ ...prev, [currentCard.id]: nextStage }));
    setFeedback(null);
    setWrittenInput("");

    setQueue((prev) => {
      const [, ...rest] = prev;
      if (nextStage >= 2) {
        return rest;
      }
      // Yanlış veya henüz 1. aşamada olan kartı birkaç adım sonraya yeniden kuyruğa ekle
      const insertPos = Math.min(rest.length, wasCorrect ? 3 : 2);
      const nextQueue = [...rest];
      nextQueue.splice(insertPos, 0, currentCard);
      return nextQueue;
    });
  }

  function handleReset() {
    setRoundSalt((s) => s + 1);
    setStages({});
    setMistakes({});
    setFeedback(null);
    setWrittenInput("");
    setTotalAttempts(0);
    setCorrectAttempts(0);
    setQueue(sortCardsByWeakness(initialCards));
  }

  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 100;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <StudyHeader
        setId={setId}
        setTitle={setTitle}
        activeMode="learn"
        completedCount={masteredCount}
        totalCount={initialCards.length}
      />

      {!currentCard ? (
        <Card className="space-y-5 bg-surface-elevated p-10 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-status-easy" />
          <div>
            <h2 className="text-2xl font-extrabold text-ink">
              Tebrikler, Tüm Terimlerde Ustalaştınız!
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Doğruluk Oranı: <strong className="text-ink">%{accuracy}</strong> ({correctAttempts} /{" "}
              {totalAttempts} deneme)
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="secondary" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Yeni Öğrenme Turu
            </Button>
            <Link href={`/sets/${setId}/study`}>
              <Button variant="primary">3B Bilgi Kartlarına Dön</Button>
            </Link>
            <Link href={`/sets/${setId}`}>
              <Button variant="ghost">{tr.study.backToSet}</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="space-y-6 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={isWrittenStep ? "accent" : "default"}>
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              {isWrittenStep ? "Aşama 2: Yazılı Pekiştirme" : "Aşama 1: Kavram Tanıma"}
            </Badge>
            <button
              type="button"
              aria-label={tr.study.speakLabel}
              onClick={() => speak(currentCard.definition)}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-ink-muted hover:bg-surface-elevated hover:text-ink"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          <div className="py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Tanım</p>
            <p className="mt-2 text-xl font-bold leading-relaxed text-ink sm:text-2xl">
              {currentCard.definition}
            </p>
            {currentCard.hint ? (
              <p className="mt-2 text-xs text-accent">İpucu: {currentCard.hint}</p>
            ) : null}
          </div>

          {!isWrittenStep ? (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-ink-muted">{tr.study.learnChooseAnswer}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {choices.map((option) => {
                  const isExpected = option === currentCard.term;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => submitEvaluation(isExpected)}
                      className={cn(
                        "min-h-[52px] rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors",
                        feedback && isExpected
                          ? "border-status-easy bg-status-easy/15 text-status-easy"
                          : "border-line bg-surface-elevated text-ink hover:border-accent hover:bg-card-hover",
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              {!feedback ? (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => submitEvaluation(false)}
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    {tr.study.learnDontKnow}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (feedback) {
                  advanceQueue();
                } else {
                  submitEvaluation(isWrittenAnswerCorrect(writtenInput, currentCard.term));
                }
              }}
              className="space-y-3"
            >
              <p className="text-xs font-semibold text-ink-muted">{tr.study.learnWriteAnswer}</p>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Input
                  autoFocus
                  disabled={Boolean(feedback)}
                  value={writtenInput}
                  onChange={(e) => setWrittenInput(e.target.value)}
                  placeholder={tr.study.learnInputPlaceholder}
                  aria-label={tr.study.learnWriteAnswer}
                />
                {!feedback ? (
                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" disabled={!writtenInput.trim()}>
                      {tr.study.learnCheckBtn}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => submitEvaluation(false)}
                    >
                      {tr.study.learnDontKnow}
                    </Button>
                  </div>
                ) : null}
              </div>
            </form>
          )}

          {feedback ? (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "flex flex-col items-start justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center",
                feedback.correct
                  ? "border-status-easy/40 bg-status-easy/15 text-status-easy"
                  : "border-status-repeat/40 bg-status-repeat/15 text-status-repeat",
              )}
            >
              <div className="flex items-start gap-2.5">
                {feedback.correct ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                )}
                <div className="text-sm">
                  <p className="font-bold">
                    {feedback.correct ? tr.study.learnCorrectMsg : tr.study.learnWrongMsg}
                  </p>
                  {!feedback.correct ? (
                    <p className="mt-0.5 font-extrabold text-ink">{feedback.expected}</p>
                  ) : null}
                </div>
              </div>
              <Button variant="primary" size="sm" onClick={advanceQueue}>
                {tr.study.learnContinueBtn}
              </Button>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}

