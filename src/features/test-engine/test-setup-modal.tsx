"use client";

import * as React from "react";
import { FileCheck2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { AnswerDirection, TestSetupConfig } from "@/features/test-engine/generator";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";

interface TestSetupModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  setTitle: string;
  maxQuestions: number;
  initialConfig: TestSetupConfig;
  onStartTest: (config: TestSetupConfig) => void;
}

export function TestSetupModal({
  open,
  onOpenChange,
  setTitle,
  maxQuestions,
  initialConfig,
  onStartTest,
}: TestSetupModalProps) {
  const [count, setCount] = React.useState(initialConfig.questionCount);
  const [answerWith, setAnswerWith] = React.useState<AnswerDirection>(initialConfig.answerWith);
  const [tf, setTf] = React.useState(initialConfig.includeTrueFalse);
  const [mc, setMc] = React.useState(initialConfig.includeMultipleChoice);
  const [matching, setMatching] = React.useState(initialConfig.includeMatching);
  const [written, setWritten] = React.useState(initialConfig.includeWritten);

  const anyTypeSelected = tf || mc || matching || written;

  function handleStart(e: React.FormEvent) {
    e.preventDefault();
    const clampedCount = Math.max(1, Math.min(maxQuestions, Number(count) || 1));
    onStartTest({
      questionCount: clampedCount,
      answerWith,
      includeTrueFalse: tf,
      includeMultipleChoice: anyTypeSelected ? mc : true,
      includeMatching: matching,
      includeWritten: written,
    });
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={tr.testMode.setupTitle}
      description={setTitle}
      className="max-w-md"
    >
      <form onSubmit={handleStart} className="space-y-4">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-ink-on shadow-glow">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink">{tr.testMode.questionsLabel}</p>
              <p className="text-xs text-ink-muted">
                ({tr.testMode.maxPrefix} {maxQuestions})
              </p>
            </div>
          </div>
          <input
            type="number"
            min={1}
            max={maxQuestions}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            aria-label={tr.testMode.questionsLabel}
            className="h-11 w-20 rounded-xl border border-line bg-card px-3 text-center text-sm font-bold tabular-nums text-ink"
          />
        </div>

        <div className="flex items-center justify-between border-b border-line pb-4">
          <span className="text-sm font-bold text-ink">{tr.testMode.answerWithLabel}</span>
          <select
            value={answerWith}
            onChange={(e) => setAnswerWith(e.target.value as AnswerDirection)}
            aria-label={tr.testMode.answerWithLabel}
            className="h-10 rounded-full border border-line bg-card px-4 text-sm font-semibold text-ink"
          >
            <option value="BOTH">{tr.testMode.answerBoth}</option>
            <option value="TERM">{tr.testMode.answerTerm}</option>
            <option value="DEFINITION">{tr.testMode.answerDef}</option>
          </select>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between py-1">
            <span className="text-sm font-semibold text-ink">{tr.testMode.typeTrueFalse}</span>
            <Switch checked={tf} onCheckedChange={setTf} label={tr.testMode.typeTrueFalse} />
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-sm font-semibold text-ink">{tr.testMode.typeMultipleChoice}</span>
            <Switch
              checked={mc}
              onCheckedChange={setMc}
              label={tr.testMode.typeMultipleChoice}
            />
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-sm font-semibold text-ink">{tr.testMode.typeMatching}</span>
            <Switch
              checked={matching}
              onCheckedChange={setMatching}
              label={tr.testMode.typeMatching}
            />
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-sm font-semibold text-ink">{tr.testMode.typeWritten}</span>
            <Switch
              checked={written}
              onCheckedChange={setWritten}
              label={tr.testMode.typeWritten}
            />
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <Button type="submit" variant="primary" size="md">
            {tr.testMode.startTestBtn}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

