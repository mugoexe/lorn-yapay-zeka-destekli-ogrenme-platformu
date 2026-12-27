"use client";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pager, PAGE_SIZE } from "./pager";
import type { ExportableCardItem } from "./deck-export";
export function TermList({ cards }: { cards: (ExportableCardItem & { id: string })[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const q = query.trim().toLocaleLowerCase("tr-TR");
  const filtered = cards
    .map((card, idx) => ({ card, idx }))
    .filter(
      ({ card }) =>
        !q || (card.term + " " + card.definition).toLocaleLowerCase("tr-TR").includes(q),
    );
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Bu Setteki Terimler ({cards.length})
        </h2>
        {cards.length > PAGE_SIZE && (
          <Input
            className="max-w-xs"
            aria-label="Set içinde ara"
            placeholder="Terim veya tanım ara"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        )}
      </div>
      <Pager count={filtered.length} page={page} onChange={setPage} />
      {!filtered.length && <p role="status">Eşleşen kart bulunamadı.</p>}
      {filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(({ card, idx }) => (
        <Card key={card.id} className="p-4">
          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-5 sm:border-r sm:border-line sm:pr-4">
              <span className="text-[11px] font-bold tabular-nums text-ink-muted">#{idx + 1}</span>
              <p className="mt-0.5 text-base font-bold text-ink">{card.term}</p>
            </div>
            <div className="sm:col-span-7">
              <p className="text-sm text-ink">{card.definition}</p>
              {card.hint ? <p className="mt-1.5 text-xs text-accent">İpucu: {card.hint}</p> : null}
            </div>
          </div>
        </Card>
      ))}
    </section>
  );
}
