"use client";

import * as React from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { EmbeddedSetSummary } from "./service";

export function EmbeddedStudySetCard({
  setSummary,
  fallbackTitle,
  linkedSetId,
}: {
  setSummary?: EmbeddedSetSummary | null;
  fallbackTitle: string;
  linkedSetId: string | null;
}) {
  const [cardIdx, setCardIdx] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);

  if (!linkedSetId || !setSummary) {
    return (
      <div className="rounded-xl border border-line bg-surface p-4 text-xs text-ink-muted">
        Bağlı bilgi kartı seti bulunamadı veya erişim izni sona erdi.
      </div>
    );
  }

  const cards = setSummary.sampleCards;
  const activeCard = cards[cardIdx];

  return (
    <div className="rounded-2xl border border-accent/35 bg-surface-elevated p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" />
          <span className="text-sm font-bold text-ink">
            {setSummary.title || fallbackTitle}
          </span>
          <Badge variant="accent">{setSummary.cardCount} Kart</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Link
            href={`/sets/${linkedSetId}`}
            className="rounded-lg bg-card px-2.5 py-1.5 font-semibold text-ink hover:bg-card-hover"
          >
            Sete Git
          </Link>
          <Link
            href={`/sets/${linkedSetId}/learn`}
            className="rounded-lg bg-card px-2.5 py-1.5 font-semibold text-ink hover:bg-card-hover"
          >
            Öğren
          </Link>
          <Link
            href={`/sets/${linkedSetId}/test`}
            className="rounded-lg bg-accent px-2.5 py-1.5 font-semibold text-ink-on hover:bg-accent-hover"
          >
            Test Çöz
          </Link>
        </div>
      </div>

      {activeCard ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[110px] w-full flex-col items-center justify-center rounded-xl border border-line bg-card p-4 text-center transition-colors hover:bg-card-hover"
          >
            <span className="mb-1 text-[11px] font-bold uppercase tracking-wider text-accent">
              {flipped
                ? "Tanım / Cevap (Çevirmek için tıkla)"
                : "Terim / Soru (Çevirmek için tıkla)"}
            </span>
            <p className="text-sm font-semibold text-ink">
              {flipped ? activeCard.definition : activeCard.term}
            </p>
          </button>

          {cards.length > 1 ? (
            <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((prev) => (prev - 1 + cards.length) % cards.length);
                }}
                className="py-1 font-semibold hover:text-ink"
              >
                ← Önceki Kart
              </button>
              <span>
                {cardIdx + 1} / {cards.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setCardIdx((prev) => (prev + 1) % cards.length);
                }}
                className="py-1 font-semibold hover:text-ink"
              >
                Sonraki Kart →
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
