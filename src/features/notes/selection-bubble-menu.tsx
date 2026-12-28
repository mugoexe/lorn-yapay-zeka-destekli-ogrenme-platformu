"use client";

import * as React from "react";
import {
  Bold,
  Code,
  Highlighter,
  Italic,
  Link2,
  Sigma,
  Sparkles,
  Strikethrough,
} from "lucide-react";

export type InlineWrapKind =
  | "bold"
  | "italic"
  | "strike"
  | "code"
  | "hl_sari"
  | "hl_yesil"
  | "hl_pembe"
  | "hl_mavi"
  | "math"
  | "wikilink"
  | "cloze";

export function wrapSelectedText(
  source: string,
  start: number,
  end: number,
  kind: InlineWrapKind,
): { nextText: string; nextStart: number; nextEnd: number } {
  const safeStart = Math.max(0, Math.min(start, source.length));
  const safeEnd = Math.max(safeStart, Math.min(end, source.length));
  const selected = source.slice(safeStart, safeEnd) || "metin";

  let prefix = "";
  let suffix = "";

  switch (kind) {
    case "bold":
      prefix = "**";
      suffix = "**";
      break;
    case "italic":
      prefix = "*";
      suffix = "*";
      break;
    case "strike":
      prefix = "~~";
      suffix = "~~";
      break;
    case "code":
      prefix = "`";
      suffix = "`";
      break;
    case "hl_sari":
      prefix = "==sari:";
      suffix = "==";
      break;
    case "hl_yesil":
      prefix = "==yesil:";
      suffix = "==";
      break;
    case "hl_pembe":
      prefix = "==pembe:";
      suffix = "==";
      break;
    case "hl_mavi":
      prefix = "==mavi:";
      suffix = "==";
      break;
    case "math":
      prefix = "$";
      suffix = "$";
      break;
    case "wikilink":
      prefix = "[[";
      suffix = "]]";
      break;
    case "cloze":
      prefix = "{{";
      suffix = "}}";
      break;
  }

  const nextText =
    source.slice(0, safeStart) + prefix + selected + suffix + source.slice(safeEnd);
  return {
    nextText,
    nextStart: safeStart + prefix.length,
    nextEnd: safeStart + prefix.length + selected.length,
  };
}

export function SelectionBubbleMenu({
  onApplyFormat,
}: {
  onApplyFormat: (kind: InlineWrapKind) => void;
}) {
  return (
    <div
      role="toolbar"
      aria-label="Metin biçimlendirme ve fosforlu kalem menüsü"
      onMouseDown={(e) => {
        // Seçimin kaybolmasını önle
        e.preventDefault();
      }}
      className="mb-1.5 inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface-elevated px-2 py-1 shadow-card"
    >
      <button
        type="button"
        title="Kalın (Ctrl+B)"
        onClick={() => onApplyFormat("bold")}
        className="rounded-lg p-1.5 text-xs font-bold text-ink hover:bg-card"
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="İtalik (Ctrl+I)"
        onClick={() => onApplyFormat("italic")}
        className="rounded-lg p-1.5 text-xs text-ink hover:bg-card"
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Üstü Çizili"
        onClick={() => onApplyFormat("strike")}
        className="rounded-lg p-1.5 text-xs text-ink hover:bg-card"
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Satır İçi Kod (Ctrl+E)"
        onClick={() => onApplyFormat("code")}
        className="rounded-lg p-1.5 text-xs text-ink hover:bg-card"
      >
        <Code className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-4 w-px bg-line" />

      {/* 4 Renkli Fosforlu Kalem */}
      <span className="inline-flex items-center gap-1 px-0.5" title="Fosforlu Kalem">
        <Highlighter className="h-3.5 w-3.5 text-ink-muted" />
        <button
          type="button"
          aria-label="Sarı fosforlu vurgu"
          title="Sarı Fosforlu Kalem"
          onClick={() => onApplyFormat("hl_sari")}
          className="h-4 w-4 rounded-full border border-white/25 bg-amber-400 hover:scale-110"
        />
        <button
          type="button"
          aria-label="Yeşil fosforlu vurgu"
          title="Yeşil Fosforlu Kalem"
          onClick={() => onApplyFormat("hl_yesil")}
          className="h-4 w-4 rounded-full border border-white/25 bg-emerald-400 hover:scale-110"
        />
        <button
          type="button"
          aria-label="Pembe fosforlu vurgu"
          title="Pembe Fosforlu Kalem"
          onClick={() => onApplyFormat("hl_pembe")}
          className="h-4 w-4 rounded-full border border-white/25 bg-rose-400 hover:scale-110"
        />
        <button
          type="button"
          aria-label="Mavi fosforlu vurgu"
          title="Mavi Fosforlu Kalem"
          onClick={() => onApplyFormat("hl_mavi")}
          className="h-4 w-4 rounded-full border border-white/25 bg-sky-400 hover:scale-110"
        />
      </span>

      <span className="mx-0.5 h-4 w-px bg-line" />

      <button
        type="button"
        title="Matematik Formülü ($...$)"
        onClick={() => onApplyFormat("math")}
        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold text-ink hover:bg-card"
      >
        <Sigma className="h-3.5 w-3.5 text-accent" />
      </button>
      <button
        type="button"
        title="Başka Not Sayfasına Bağla ([[Sayfa]])"
        onClick={() => onApplyFormat("wikilink")}
        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold text-ink hover:bg-card"
      >
        <Link2 className="h-3.5 w-3.5 text-accent" />
        <span>[[Sayfa]]</span>
      </button>
      <button
        type="button"
        title="Kart Boşluğu Yap ({{cevap}})"
        onClick={() => onApplyFormat("cloze")}
        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold text-accent hover:bg-card"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Boşluk Kartı</span>
      </button>
    </div>
  );
}
