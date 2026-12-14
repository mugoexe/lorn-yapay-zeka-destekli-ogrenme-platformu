"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AskLornFab() {
  const [open, setOpen] = React.useState(false);
  const [question, setQuestion] = React.useState("");

  return (
    <>
      <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-canvas shadow-card transition-transform hover:scale-[1.03]"
        >
          <span>{tr.brand.askAssistant}</span>
          <Sparkles className="h-4 w-4 text-accent" />
        </button>
      </div>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={tr.assistantModal.title}
        description={tr.assistantModal.description}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuestion("");
          }}
          className="space-y-4"
        >
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={tr.assistantModal.inputPlaceholder}
            aria-label={tr.assistantModal.inputPlaceholder}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {tr.assistantModal.close}
            </Button>
            <Button type="submit" variant="primary" disabled={question.trim().length === 0}>
              {tr.assistantModal.send}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

