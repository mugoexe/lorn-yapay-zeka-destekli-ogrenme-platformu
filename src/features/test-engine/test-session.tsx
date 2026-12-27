"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, List, Printer, SlidersHorizontal, Volume2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import { useSpeechSynthesis } from "@/hooks/use-speech-synthesis";
import {
  generateTestQuestions,
  gradeTestSubmission,
  type GeneratedTestQuestion,
  type GradedTestSummary,
  type QuestionType,
  type TestSetupConfig,
  type TestSourceCard,
  type UserQuestionResponse,
} from "@/features/test-engine/generator";
import { startExamAction, saveTestAttemptAction } from "@/features/test-engine/actions";
import { StudyHeader } from "@/features/study/study-header";
import { TestSetupModal } from "@/features/test-engine/test-setup-modal";
import { TestPrintSheet } from "@/features/test-engine/test-print-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface TestSessionProps {
  setId: string;
  setTitle: string;
  isAuthenticated: boolean;
  cards: TestSourceCard[];
  count: number;
}

const typeNames: Record<QuestionType, string> = {
  TRUE_FALSE: tr.testMode.typeTrueFalse,
  MULTIPLE_CHOICE: tr.testMode.typeMultipleChoice,
  MATCHING: tr.testMode.typeMatching,
  WRITTEN: tr.testMode.typeWritten,
};

export function TestSession({ setId, setTitle, isAuthenticated, cards, count }: TestSessionProps) {
  const { notify } = useToast();
  const { speak } = useSpeechSynthesis();

  const defaultConfig: TestSetupConfig = React.useMemo(
    () => ({
      questionCount: Math.min(20, count),
      answerWith: "BOTH",
      includeTrueFalse: count >= 4,
      includeMultipleChoice: true,
      includeMatching: count >= 4,
      includeWritten: count >= 3,
    }),
    [count],
  );

  const [config, setConfig] = React.useState<TestSetupConfig>(defaultConfig);
  const [questions, setQuestions] = React.useState<GeneratedTestQuestion[]>(() =>
    generateTestQuestions(cards, defaultConfig),
  );
  const [responses, setResponses] = React.useState<Record<string, UserQuestionResponse>>({});
  const [summary, setSummary] = React.useState<GradedTestSummary | null>(null);
  const [setupOpen, setSetupOpen] = React.useState(true);
  const [showRail, setShowRail] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const answeredCount = React.useMemo(
    () =>
      questions.filter((q) => {
        const r = responses[q.id];
        return Boolean(r?.dontKnow || r?.answer?.trim());
      }).length,
    [questions, responses],
  );

  const [sessionId, setSessionId] = React.useState("");
  async function rebuildTest(nextConfig: TestSetupConfig) {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (isAuthenticated) {
        const result = await startExamAction(setId, nextConfig);
        if (!result.data) {
          notify(result.error ?? "Başlatılamadı", "error");
          setSetupOpen(true);
          return;
        }
        setSessionId(result.data.id);
        setQuestions(result.data.questions);
      } else setQuestions(generateTestQuestions(cards, nextConfig, crypto.randomUUID()));
      setConfig(nextConfig);
      setResponses({});
      setSummary(null);
    } catch {
      notify("Bağlantı kesildi.", "error");
      setSetupOpen(true);
    } finally {
      setSubmitting(false);
    }
  }

  function setAnswer(questionId: string, answer: string) {
    if (summary || submitting) return;
    setResponses((prev) => ({ ...prev, [questionId]: { answer, dontKnow: false } }));
  }

  function setDontKnow(questionId: string) {
    if (summary || submitting) return;
    setResponses((prev) => ({ ...prev, [questionId]: { answer: "", dontKnow: true } }));
  }

  function scrollToQuestion(qIndex: number) {
    const el = document.getElementById(`test-question-${qIndex}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function handleFinishTest() {
    if (submitting) return;
    if (isAuthenticated) {
      setSubmitting(true);
      try {
        const result = await saveTestAttemptAction({
          sessionId,
          answers: Object.entries(responses).map(([questionId, r]) => ({ questionId, ...r })),
        });
        if (!result.data) {
          notify(result.error ?? "Kaydedilemedi", "error");
          return;
        }
        setSummary(result.data.summary);
        setQuestions(result.data.questions);
      } catch {
        notify("Bağlantı kesildi. Aynı yanıtlarla tekrar deneyin.", "error");
        return;
      } finally {
        setSubmitting(false);
      }
    } else setSummary(gradeTestSubmission(questions, responses));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <div className="no-print mx-auto max-w-6xl space-y-6">
        <StudyHeader
          setId={setId}
          setTitle={setTitle}
          activeMode="test"
          completedCount={answeredCount}
          totalCount={questions.length}
          onOpenSettings={() => setSetupOpen(true)}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowRail((p) => !p)}>
            <List className="h-4 w-4" />
            {showRail ? tr.testMode.hideQuestionList : tr.testMode.showQuestionList}
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSetupOpen(true)}>
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              {tr.testMode.reconfigureBtn}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4 text-accent" />
              {tr.testMode.printTestBtn}
            </Button>
          </div>
        </div>

        {!questions.length && (
          <Button disabled={submitting} onClick={() => setSetupOpen(true)}>
            {submitting ? "Hazırlanıyor…" : "Sınavı ayarla"}
          </Button>
        )}
        {summary ? (
          <Card className="space-y-5 bg-surface-elevated p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                {isAuthenticated && (
                  <Link className="font-bold text-accent" href="/today">
                    Yanlış defterime git →
                  </Link>
                )}
                <h2 className="text-2xl font-extrabold text-ink">{tr.testMode.resultTitle}</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Başarı Skoru: <strong className="text-ink">%{summary.scorePercent}</strong>{" "}
                  {submitting ? "(Kaydediliyor...)" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="success">
                  {tr.testMode.correctLabel}: {summary.correctCount}
                </Badge>
                <Badge variant="warn">
                  {tr.testMode.wrongLabel}: {summary.wrongCount}
                </Badge>
                <Badge variant="default">
                  Bilmiyorum: {summary.details.filter((d) => d.dontKnow && !d.blank).length} · Boş:{" "}
                  {summary.details.filter((d) => d.blank).length}
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={() => setSetupOpen(true)}>
                {tr.testMode.newTestBtn}
              </Button>
              <Link href={`/sets/${setId}/learn`}>
                <Button variant="primary">{tr.testMode.practiceWeakBtn}</Button>
              </Link>
            </div>
          </Card>
        ) : null}

        <div className="flex items-start gap-6">
          {/* Sol Soru Gezinti Listesi (Referans Görsel 4) */}
          {showRail ? (
            <aside
              aria-label="Soru gezinti listesi"
              className="sticky top-24 hidden w-44 shrink-0 rounded-2xl border border-line bg-surface p-3 md:block"
            >
              <p className="mb-2 px-2 text-xs font-bold uppercase tracking-wider text-accent">
                {tr.testMode.showQuestionList}
              </p>
              <ul className="max-h-[65vh] space-y-1 overflow-y-auto">
                {questions.map((q) => {
                  const r = responses[q.id];
                  const answered = Boolean(r?.dontKnow || r?.answer?.trim());
                  const detail = summary?.details.find((d) => d.questionId === q.id);
                  return (
                    <li key={q.id}>
                      <button
                        type="button"
                        onClick={() => scrollToQuestion(q.index)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                          detail
                            ? detail.isCorrect
                              ? "bg-status-easy/15 text-status-easy"
                              : "bg-status-repeat/15 text-status-repeat"
                            : answered
                              ? "bg-card text-ink"
                              : "text-ink-muted hover:bg-surface-elevated hover:text-ink",
                        )}
                      >
                        <span>Soru {q.index}</span>
                        <span>{detail ? (detail.isCorrect ? "✓" : "✕") : answered ? "•" : ""}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>
          ) : null}

          {/* Merkez Dikey Soru Kartları Akışı (Referans Görsel 4) */}
          <div className="min-w-0 flex-1 space-y-5">
            {questions.map((q) => {
              const resp = responses[q.id];
              const detail = summary?.details.find((d) => d.questionId === q.id);

              return (
                <Card key={q.id} id={`test-question-${q.index}`} className="space-y-5 p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ink-muted">{q.promptLabel}</span>
                      <button
                        type="button"
                        aria-label="Soruyu sesli oku"
                        onClick={() => speak(q.promptText)}
                        className="rounded-full p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <Badge variant="default">{typeNames[q.type]}</Badge>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-ink-muted">
                      {q.index} / {questions.length}
                    </span>
                  </div>

                  <div className="py-2">
                    <p className="text-xl font-semibold text-ink">{q.promptText}</p>
                    {q.type === "TRUE_FALSE" ? (
                      <div className="mt-3 rounded-xl border border-line bg-surface-elevated p-3.5">
                        <span className="text-xs font-semibold text-ink-muted">
                          {q.answerLabel} Önerisi:
                        </span>
                        <p className="mt-1 text-base font-bold text-ink">{q.pairedCandidate}</p>
                      </div>
                    ) : null}
                  </div>

                  {q.type === "MULTIPLE_CHOICE" ? (
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-ink-muted">
                        {tr.testMode.chooseAnswer}
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const selected = !resp?.dontKnow && resp?.answer === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={Boolean(summary)}
                              onClick={() => setAnswer(q.id, opt)}
                              className={cn(
                                "min-h-[52px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors",
                                selected
                                  ? "border-accent bg-accent-subtle text-ink"
                                  : "border-line bg-surface-elevated/60 text-ink hover:border-ink-muted",
                              )}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : q.type === "TRUE_FALSE" ? (
                    <div className="grid grid-cols-2 gap-3">
                      {(["TRUE", "FALSE"] as const).map((val) => {
                        const selected = !resp?.dontKnow && resp?.answer === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            disabled={Boolean(summary)}
                            onClick={() => setAnswer(q.id, val)}
                            className={cn(
                              "min-h-[52px] rounded-xl border px-4 py-3 text-sm font-bold transition-colors",
                              selected
                                ? "border-accent bg-accent-subtle text-ink"
                                : "border-line bg-surface-elevated/60 text-ink hover:border-ink-muted",
                            )}
                          >
                            {val === "TRUE" ? tr.testMode.trueOption : tr.testMode.falseOption}
                          </button>
                        );
                      })}
                    </div>
                  ) : q.type === "MATCHING" ? (
                    <label className="block space-y-2">
                      <span className="text-xs font-semibold text-ink-muted">
                        {tr.testMode.selectMatch}
                      </span>
                      <select
                        disabled={Boolean(summary)}
                        value={resp?.dontKnow ? "" : (resp?.answer ?? "")}
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                        className="flex min-h-[48px] w-full rounded-xl border border-line bg-surface-elevated px-4 text-sm text-ink"
                      >
                        <option value="">-- Seçiniz --</option>
                        {q.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="block space-y-2">
                      <span className="text-xs font-semibold text-ink-muted">
                        {tr.testMode.writeYourAnswer}
                      </span>
                      <Input
                        disabled={Boolean(summary)}
                        value={resp?.dontKnow ? "" : (resp?.answer ?? "")}
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                        placeholder={`${q.answerLabel} yazın...`}
                      />
                    </label>
                  )}

                  {!summary ? (
                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => setDontKnow(q.id)}
                        className={cn(
                          "text-xs font-semibold transition-colors",
                          resp?.dontKnow
                            ? "text-status-warn underline"
                            : "text-accent hover:underline",
                        )}
                      >
                        {resp?.dontKnow ? "Bilmiyorum olarak işaretlendi" : tr.testMode.dontKnowBtn}
                      </button>
                    </div>
                  ) : detail ? (
                    <div
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl border p-3.5 text-sm",
                        detail.isCorrect
                          ? "border-status-easy/40 bg-status-easy/15 text-status-easy"
                          : "border-status-repeat/40 bg-status-repeat/15 text-status-repeat",
                      )}
                    >
                      {detail.isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      )}
                      <div>
                        <p className="font-bold">
                          {detail.isCorrect
                            ? detail.uncertain
                              ? "Yaklaşık eşleşme"
                              : "Doğru yanıt!"
                            : detail.dontKnow
                              ? detail.blank
                                ? "Boş bırakıldı"
                                : "Bilmiyorum"
                              : `Yanıtınız: ${detail.userAnswer}`}
                        </p>
                        {!detail.isCorrect ? (
                          <p className="mt-0.5 text-ink">
                            Doğru Cevap: <strong>{detail.correctAnswer}</strong>
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </Card>
              );
            })}

            {!summary && questions.length > 0 ? (
              <div className="flex justify-center pt-4">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  onClick={handleFinishTest}
                >
                  {tr.testMode.submitTestBtn}
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        <TestSetupModal
          open={setupOpen}
          onOpenChange={setSetupOpen}
          setTitle={setTitle}
          maxQuestions={count}
          initialConfig={config}
          onStartTest={rebuildTest}
        />
      </div>

      <TestPrintSheet setTitle={setTitle} questions={questions} />
    </>
  );
}
