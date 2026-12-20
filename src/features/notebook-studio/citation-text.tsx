"use client";

import * as React from "react";
import type { CitationItem } from "@/server/ai/provider";

interface CitationTextProps {
  content: string;
  citations: readonly CitationItem[];
  onSelectCitation: (citation: CitationItem) => void;
}

function renderInlineSegments(
  line: string,
  citationMap: Map<number, CitationItem>,
  onSelectCitation: (citation: CitationItem) => void,
) {
  // **kalın** ve [1] atıf rozetlerini güvenli React düğümlerine dönüştür (XSS riski sıfır)
  const parts = line.split(/(\*\*[^*]+\*\*|\[\d+\])/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const citMatch = part.match(/^\[(\d+)\]$/);
    if (citMatch?.[1]) {
      const refNum = Number(citMatch[1]);
      const found = citationMap.get(refNum);
      if (found) {
        return (
          <button
            key={idx}
            type="button"
            title={`${found.sourceTitle} — Sayfa ${found.pageNumber}`}
            onClick={() => onSelectCitation(found)}
            className="mx-0.5 inline-flex min-w-[22px] items-center justify-center rounded-md border border-accent/40 bg-accent-subtle px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-accent transition-colors hover:bg-accent hover:text-ink-on"
          >
            {refNum}
          </button>
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function CitationRichText({
  content,
  citations,
  onSelectCitation,
}: CitationTextProps) {
  const citationMap = React.useMemo(
    () => new Map(citations.map((c) => [c.index, c])),
    [citations],
  );

  const lines = content.split(/\r?\n/);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-ink/95">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith("### ")) {
          return (
            <h3 key={idx} className="pt-1 text-base font-extrabold text-ink">
              {trimmed.slice(4)}
            </h3>
          );
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <p className="flex-1">
                {renderInlineSegments(trimmed.slice(2), citationMap, onSelectCitation)}
              </p>
            </div>
          );
        }
        return (
          <p key={idx}>{renderInlineSegments(trimmed, citationMap, onSelectCitation)}</p>
        );
      })}
    </div>
  );
}

