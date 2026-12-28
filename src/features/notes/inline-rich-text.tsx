"use client";

import * as React from "react";
import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { LatexMathView } from "./latex-mathml";
import type { NotePageTreeItem } from "./service";

const HIGHLIGHT_CLASSES: Record<string, string> = {
  sari: "bg-amber-400/30 text-ink px-1 py-0.5 rounded",
  yesil: "bg-emerald-400/30 text-ink px-1 py-0.5 rounded",
  pembe: "bg-rose-400/30 text-ink px-1 py-0.5 rounded",
  mavi: "bg-sky-400/30 text-ink px-1 py-0.5 rounded",
};

function ClozeInlinePill({ answer }: { answer: string }) {
  const [revealed, setRevealed] = React.useState(false);
  return (
    <button
      type="button"
      title={revealed ? "Gizlemek için tıkla" : "Cevabı görmek için tıkla"}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((r) => !r);
      }}
      className={cn(
        "mx-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-bold transition-colors",
        revealed
          ? "border-status-easy/50 bg-status-easy/20 text-ink"
          : "border-accent/50 bg-accent/20 text-accent hover:bg-accent/30",
      )}
    >
      {revealed ? answer : "•••"}
    </button>
  );
}

interface InlineRichTextProps {
  text: string;
  allPages?: NotePageTreeItem[];
  onNavigateWikiLink?: (targetTitle: string, matchedPage?: NotePageTreeItem) => void;
  className?: string;
}

const TOKEN_REGEX =
  /(\[\[[^\[\]\n]{1,160}\]\]|\{\{[^{}\n]{1,140}\}\}|==(?:(sari|yesil|pembe|mavi):)?([^=\n]{1,400})==|`[^`\n]{1,300}`|\$[^$\n]{1,240}\$|\*\*[^*\n]{1,400}\*\*|~~[^~\n]{1,400}~~|\*[^*\n]{1,400}\*)/g;

export function InlineRichText({
  text,
  allPages,
  onNavigateWikiLink,
  className,
}: InlineRichTextProps) {
  const pageByTitle = React.useMemo(() => {
    const map = new Map<string, NotePageTreeItem>();
    for (const p of allPages ?? []) {
      map.set(p.title.trim().toLocaleLowerCase("tr-TR"), p);
    }
    return map;
  }, [allPages]);

  const lines = text.split("\n");

  return (
    <span className={cn("whitespace-pre-wrap break-words", className)}>
      {lines.map((line, lineIdx) => {
        const parts: React.ReactNode[] = [];
        let lastIdx = 0;
        let match: RegExpExecArray | null;
        TOKEN_REGEX.lastIndex = 0;

        while ((match = TOKEN_REGEX.exec(line)) !== null) {
          if (match.index > lastIdx) {
            parts.push(line.slice(lastIdx, match.index));
          }
          const raw = match[0];
          const key = `${lineIdx}_${match.index}`;

          if (raw.startsWith("[[") && raw.endsWith("]]")) {
            const linkTitle = raw.slice(2, -2).trim();
            const found = pageByTitle.get(linkTitle.toLocaleLowerCase("tr-TR"));
            parts.push(
              <button
                key={key}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigateWikiLink?.(linkTitle, found);
                }}
                className={cn(
                  "mx-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold transition-colors",
                  found
                    ? "bg-accent/15 text-accent hover:bg-accent/25"
                    : "border border-dashed border-accent/50 text-accent hover:bg-accent/10",
                )}
              >
                {found ? (
                  <span>{found.icon}</span>
                ) : (
                  <FileText className="h-3 w-3" />
                )}
                <span>{linkTitle}</span>
              </button>,
            );
          } else if (raw.startsWith("{{") && raw.endsWith("}}")) {
            parts.push(
              <ClozeInlinePill key={key} answer={raw.slice(2, -2).trim()} />,
            );
          } else if (raw.startsWith("==") && raw.endsWith("==")) {
            const colorKey = match[2] ?? "sari";
            const hlBody = match[3] ?? raw.slice(2, -2);
            parts.push(
              <mark
                key={key}
                className={HIGHLIGHT_CLASSES[colorKey] ?? HIGHLIGHT_CLASSES.sari}
              >
                {hlBody}
              </mark>,
            );
          } else if (raw.startsWith("`") && raw.endsWith("`")) {
            parts.push(
              <code
                key={key}
                className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[0.85em] text-accent"
              >
                {raw.slice(1, -1)}
              </code>,
            );
          } else if (raw.startsWith("$") && raw.endsWith("$")) {
            parts.push(
              <span
                key={key}
                className="mx-0.5 inline-block rounded bg-surface px-1.5 py-0.5"
              >
                <LatexMathView latex={raw.slice(1, -1)} />
              </span>,
            );
          } else if (raw.startsWith("**") && raw.endsWith("**")) {
            parts.push(
              <strong key={key} className="font-extrabold text-ink">
                {raw.slice(2, -2)}
              </strong>,
            );
          } else if (raw.startsWith("~~") && raw.endsWith("~~")) {
            parts.push(
              <del key={key} className="text-ink-muted line-through">
                {raw.slice(2, -2)}
              </del>,
            );
          } else if (raw.startsWith("*") && raw.endsWith("*")) {
            parts.push(
              <em key={key} className="italic">
                {raw.slice(1, -1)}
              </em>,
            );
          } else {
            parts.push(raw);
          }

          lastIdx = match.index + raw.length;
        }

        if (lastIdx < line.length) {
          parts.push(line.slice(lastIdx));
        }

        return (
          <React.Fragment key={lineIdx}>
            {parts}
            {lineIdx < lines.length - 1 ? "\n" : null}
          </React.Fragment>
        );
      })}
    </span>
  );
}
