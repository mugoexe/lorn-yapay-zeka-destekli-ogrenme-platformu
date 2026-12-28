"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  FilePlus2,
  GripVertical,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { EmbeddedStudySetCard } from "./embedded-study-set-card";
import { InlineRichText } from "./inline-rich-text";
import { LatexMathView } from "./latex-mathml";
import { MermaidSvgPreview } from "./diagram-svg";
import {
  SelectionBubbleMenu,
  wrapSelectedText,
  type InlineWrapKind,
} from "./selection-bubble-menu";
import type { SlashCommandOption } from "./slash-commands";
import type { NoteBlockItem, NotePageTreeItem } from "./service";

const LazyWhiteboardBlock = dynamic(
  () => import("./whiteboard-block").then((m) => m.WhiteboardBlock),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-2xl" /> },
);

const LazyDatabaseKanbanBlock = dynamic(
  () => import("./database-kanban-block").then((m) => m.DatabaseKanbanBlock),
  { ssr: false, loading: () => <Skeleton className="h-56 w-full rounded-2xl" /> },
);

const RICH_INLINE_TYPES = new Set([
  "PARAGRAPH",
  "HEADING_1",
  "HEADING_2",
  "HEADING_3",
  "BULLET_ITEM",
  "NUMBERED_ITEM",
  "TODO",
  "CALLOUT",
  "QUOTE",
]);

const MATH_SNIPPETS = [
  { label: "Kesir", tex: "\\frac{a}{b}" },
  { label: "Kök", tex: "\\sqrt{x^2 + y^2}" },
  { label: "Toplam", tex: "\\sum_{i=1}^{n} x_i" },
  { label: "İntegral", tex: "\\int_{a}^{b} f(x) dx" },
  { label: "Matris", tex: "\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}" },
];

function AutoResizeTextarea({
  value,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  onSelectRange,
  placeholder,
  className,
  inputRef,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  onSelectRange?: (start: number, end: number) => void;
  placeholder?: string;
  className?: string;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const localRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(28, el.scrollHeight)}px`;
  }, [value]);

  function checkSelection(el: HTMLTextAreaElement) {
    onSelectRange?.(el.selectionStart ?? 0, el.selectionEnd ?? 0);
  }

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
      value={value}
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onSelect={(e) => checkSelection(e.currentTarget)}
      onKeyUp={(e) => checkSelection(e.currentTarget)}
      onMouseUp={(e) => checkSelection(e.currentTarget)}
      placeholder={placeholder}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent focus:outline-none",
        className,
      )}
    />
  );
}

function detectOpenWikiQuery(text: string): string | null {
  const openIdx = text.lastIndexOf("[[");
  if (openIdx === -1) return null;
  const after = text.slice(openIdx + 2);
  if (after.includes("]]") || after.includes("\n") || after.length > 60) {
    return null;
  }
  return after;
}

export interface NoteBlockRowProps {
  block: NoteBlockItem;
  index: number;
  totalBlocks: number;
  numberedOrder: number;
  isFocused: boolean;
  isSlashOpen: boolean;
  slashCommands: SlashCommandOption[];
  slashActiveIdx: number;
  allPages: NotePageTreeItem[];
  dropPosition: "before" | "after" | null;
  onFocusBlock: (blockId: string | null) => void;
  onRegisterRef: (blockId: string, el: HTMLTextAreaElement | null) => void;
  onContentInput: (block: NoteBlockItem, rawValue: string) => void;
  onUpdateBlock: (
    blockId: string,
    updater: (b: NoteBlockItem) => NoteBlockItem,
  ) => void;
  onKeyDown: (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    block: NoteBlockItem,
    index: number,
  ) => void;
  onApplySlash: (blockId: string, cmd: SlashCommandOption) => void;
  onInsertAfter: (blockId: string) => void;
  onMoveBlock: (index: number, direction: -1 | 1) => void;
  onRemoveBlock: (blockId: string, index: number) => void;
  onNavigateWikiLink: (targetTitle: string, matchedPage?: NotePageTreeItem) => void;
  onUploadImageFile: (file: File, targetBlockId: string) => void;
  onDragStartBlock: (index: number) => void;
  onDragOverBlock: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDropOnBlock: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDragEndBlock: () => void;
}

export const NoteBlockRow = React.memo(function NoteBlockRow({
  block,
  index,
  totalBlocks,
  numberedOrder,
  isFocused,
  isSlashOpen,
  slashCommands,
  slashActiveIdx,
  allPages,
  dropPosition,
  onFocusBlock,
  onRegisterRef,
  onContentInput,
  onUpdateBlock,
  onKeyDown,
  onApplySlash,
  onInsertAfter,
  onMoveBlock,
  onRemoveBlock,
  onNavigateWikiLink,
  onUploadImageFile,
  onDragStartBlock,
  onDragOverBlock,
  onDropOnBlock,
  onDragEndBlock,
}: NoteBlockRowProps) {
  const [selection, setSelection] = React.useState<{
    start: number;
    end: number;
  } | null>(null);
  const [editingCodePreview, setEditingCodePreview] = React.useState(false);
  const localInputRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    if (!isFocused) {
      setSelection(null);
    }
  }, [isFocused]);

  const bindRef = React.useCallback(
    (el: HTMLTextAreaElement | null) => {
      localInputRef.current = el;
      onRegisterRef(block.id, el);
    },
    [block.id, onRegisterRef],
  );

  function handleSelectionChange(start: number, end: number) {
    if (end > start) {
      setSelection({ start, end });
    } else if (selection !== null) {
      setSelection(null);
    }
  }

  function applyInlineWrap(kind: InlineWrapKind) {
    const el = localInputRef.current;
    const start = selection?.start ?? el?.selectionStart ?? 0;
    const end = selection?.end ?? el?.selectionEnd ?? start;
    const wrapped = wrapSelectedText(block.content, start, end, kind);
    onUpdateBlock(block.id, (b) => ({ ...b, content: wrapped.nextText }));
    setSelection({ start: wrapped.nextStart, end: wrapped.nextEnd });
    window.setTimeout(() => {
      if (localInputRef.current) {
        localInputRef.current.focus();
        localInputRef.current.setSelectionRange(
          wrapped.nextStart,
          wrapped.nextEnd,
        );
      }
    }, 15);
  }

  function handleEnhancedKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Ctrl/Cmd + B / I / E zengin metin kısayolları
    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === "b") {
        e.preventDefault();
        applyInlineWrap("bold");
        return;
      }
      if (k === "i") {
        e.preventDefault();
        applyInlineWrap("italic");
        return;
      }
      if (k === "e") {
        e.preventDefault();
        applyInlineWrap("code");
        return;
      }
    }

    // Tab / Shift+Tab ile Notion tarzı blok girintileme (0..4)
    if (e.key === "Tab" && block.type !== "CODE") {
      e.preventDefault();
      const curIndent = block.props.indent ?? 0;
      const nextIndent = e.shiftKey
        ? Math.max(0, curIndent - 1)
        : Math.min(4, curIndent + 1);
      if (nextIndent !== curIndent) {
        onUpdateBlock(block.id, (b) => ({
          ...b,
          props: { ...b.props, indent: nextIndent },
        }));
      }
      return;
    }

    onKeyDown(e, block, index);
  }

  // [[Sayfa]] otomatik tamamlama adayları
  const wikiQuery = isFocused ? detectOpenWikiQuery(block.content) : null;
  const wikiMatches = React.useMemo(() => {
    if (wikiQuery === null) return [];
    const q = wikiQuery.trim().toLocaleLowerCase("tr-TR");
    return allPages
      .filter((p) => !q || p.title.toLocaleLowerCase("tr-TR").includes(q))
      .slice(0, 6);
  }, [allPages, wikiQuery]);

  function completeWikiLink(targetTitle: string) {
    const openIdx = block.content.lastIndexOf("[[");
    if (openIdx === -1) return;
    const nextContent = `${block.content.slice(0, openIdx)}[[${targetTitle}]] `;
    onUpdateBlock(block.id, (b) => ({ ...b, content: nextContent }));
    window.setTimeout(() => {
      localInputRef.current?.focus();
    }, 15);
  }

  const hasRichTokens =
    !isFocused &&
    RICH_INLINE_TYPES.has(block.type) &&
    block.content.trim().length > 0 &&
    /(\*\*|\*|~~|`|==|\[\[|\{\{|\$)/.test(block.content);

  const controlsVisibility = cn(
    "transition-opacity",
    isFocused
      ? "opacity-100"
      : "opacity-0 focus-within:opacity-100 group-hover:opacity-100",
  );

  const indentPx = (block.props.indent ?? 0) * 24;

  const rowContainerRef = React.useRef<HTMLDivElement | null>(null);

  function handleTextareaBlur(e: React.FocusEvent<HTMLTextAreaElement>) {
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && rowContainerRef.current?.contains(nextTarget)) {
      return;
    }
    onFocusBlock(null);
  }

  function renderEditableOrRich(textClass: string, placeholder: string) {
    if (hasRichTokens) {
      return (
        <div
          role="textbox"
          tabIndex={0}
          onFocus={(e) => {
            if (e.target !== e.currentTarget) return;
            onFocusBlock(block.id);
            window.setTimeout(() => localInputRef.current?.focus(), 10);
          }}
          onClick={() => {
            onFocusBlock(block.id);
            window.setTimeout(() => localInputRef.current?.focus(), 10);
          }}
          className={cn("min-h-[28px] cursor-text py-0.5", textClass)}
        >
          <InlineRichText
            text={block.content}
            allPages={allPages}
            onNavigateWikiLink={onNavigateWikiLink}
          />
        </div>
      );
    }

    return (
      <AutoResizeTextarea
        inputRef={bindRef}
        onFocus={() => onFocusBlock(block.id)}
        onBlur={handleTextareaBlur}
        onSelectRange={handleSelectionChange}
        value={block.content}
        onChange={(e) => onContentInput(block, e.target.value)}
        onKeyDown={handleEnhancedKeyDown}
        placeholder={placeholder}
        className={textClass}
      />
    );
  }

  return (
    <div
      ref={rowContainerRef}
      id={`note-block-${block.id}`}
      style={indentPx > 0 ? { marginLeft: `${indentPx}px` } : undefined}
      onDragOver={(e) => onDragOverBlock(e, index)}
      onDrop={(e) => onDropOnBlock(e, index)}
      className={cn(
        "group relative flex items-start gap-1.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-surface/60",
        isFocused && "bg-surface/40",
        dropPosition === "before" && "border-t-2 border-accent",
        dropPosition === "after" && "border-b-2 border-accent",
      )}
    >
      {/* Sol: + Ekle, ⋮⋮ Sürükle-Bırak Tutamacı ve Mobil Ok Kontrolleri */}
      <div
        className={cn(
          "mt-0.5 flex shrink-0 items-center gap-0.5",
          controlsVisibility,
        )}
      >
        <button
          type="button"
          title="Altına blok ekle"
          aria-label="Altına blok ekle"
          onClick={() => onInsertAfter(block.id)}
          className="flex h-7 w-6 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(index));
            onDragStartBlock(index);
          }}
          onDragEnd={onDragEndBlock}
          title="Sürükleyip sırasını değiştir (⋮⋮)"
          aria-label="Bloğu sürükle"
          className="flex h-7 w-6 cursor-grab items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </div>

        <button
          type="button"
          title="Yukarı taşı"
          aria-label="Bloğu yukarı taşı"
          disabled={index === 0}
          onClick={() => onMoveBlock(index, -1)}
          className="flex h-7 w-6 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink disabled:opacity-30 lg:hidden"
        >
          <ArrowUp className="h-3 w-3" />
        </button>
        <button
          type="button"
          title="Aşağı taşı"
          aria-label="Bloğu aşağı taşı"
          disabled={index === totalBlocks - 1}
          onClick={() => onMoveBlock(index, 1)}
          className="flex h-7 w-6 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink disabled:opacity-30 lg:hidden"
        >
          <ArrowDown className="h-3 w-3" />
        </button>
      </div>

      {/* Blok İçeriği */}
      <div className="relative min-w-0 flex-1">
        {/* Yüzen Seçim & Fosforlu Kalem Balon Menüsü (Bubble Menu) */}
        {isFocused && selection && RICH_INLINE_TYPES.has(block.type) ? (
          <SelectionBubbleMenu onApplyFormat={applyInlineWrap} />
        ) : null}

        {block.type === "HEADING_1" ? (
          renderEditableOrRich("mt-2 text-2xl font-extrabold text-ink", "Başlık 1")
        ) : block.type === "HEADING_2" ? (
          renderEditableOrRich("mt-1.5 text-xl font-bold text-ink", "Başlık 2")
        ) : block.type === "HEADING_3" ? (
          renderEditableOrRich("mt-1 text-base font-bold text-ink", "Başlık 3")
        ) : block.type === "TODO" ? (
          <div className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={Boolean(block.props.checked)}
              onChange={(e) =>
                onUpdateBlock(block.id, (b) => ({
                  ...b,
                  props: { ...b.props, checked: e.target.checked },
                }))
              }
              className="mt-1.5 h-4 w-4 rounded border-line accent-accent"
            />
            <div className="min-w-0 flex-1">
              {renderEditableOrRich(
                cn(
                  "text-sm leading-relaxed text-ink",
                  block.props.checked && "line-through text-ink-muted",
                ),
                "Yapılacak görev...",
              )}
            </div>
          </div>
        ) : block.type === "BULLET_ITEM" ? (
          <div className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <div className="min-w-0 flex-1">
              {renderEditableOrRich(
                "text-sm leading-relaxed text-ink",
                "Liste maddesi...",
              )}
            </div>
          </div>
        ) : block.type === "NUMBERED_ITEM" ? (
          <div className="flex items-start gap-2">
            <span className="mt-0.5 min-w-[20px] text-sm font-bold text-accent">
              {numberedOrder}.
            </span>
            <div className="min-w-0 flex-1">
              {renderEditableOrRich(
                "text-sm leading-relaxed text-ink",
                "Sıralı adım...",
              )}
            </div>
          </div>
        ) : block.type === "TOGGLE" ? (
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-start gap-2">
              <button
                type="button"
                aria-label={
                  block.props.collapsed ? "Cevabı göster" : "Cevabı gizle"
                }
                onClick={() =>
                  onUpdateBlock(block.id, (b) => ({
                    ...b,
                    props: { ...b.props, collapsed: !b.props.collapsed },
                  }))
                }
                className="mt-0.5 rounded-md p-1 text-accent hover:bg-card"
              >
                {block.props.collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              <AutoResizeTextarea
                inputRef={bindRef}
                onFocus={() => onFocusBlock(block.id)}
                value={block.content}
                onChange={(e) => onContentInput(block, e.target.value)}
                onKeyDown={handleEnhancedKeyDown}
                placeholder="Açılır soru veya kavram başlığı..."
                className="text-sm font-bold text-ink"
              />
            </div>
            {!block.props.collapsed ? (
              <div className="ml-3 mt-2 border-l-2 border-accent/40 pl-4">
                <AutoResizeTextarea
                  onFocus={() => onFocusBlock(block.id)}
                  value={block.props.body ?? ""}
                  onChange={(e) =>
                    onUpdateBlock(block.id, (b) => ({
                      ...b,
                      props: { ...b.props, body: e.target.value },
                    }))
                  }
                  placeholder="Gizlenebilir açıklama / cevap (Kart üretiminde arka yüz olur)..."
                  className="text-sm text-ink-muted"
                />
              </div>
            ) : null}
          </div>
        ) : block.type === "CALLOUT" ? (
          <div
            className={cn(
              "flex items-start gap-3 rounded-xl border p-3.5",
              block.props.tone === "warn"
                ? "border-status-warn/40 bg-status-warn/10"
                : block.props.tone === "tip"
                  ? "border-status-easy/40 bg-status-easy/10"
                  : "border-accent/40 bg-accent/10",
            )}
          >
            <button
              type="button"
              title="Vurgu türünü değiştir"
              onClick={() =>
                onUpdateBlock(block.id, (b) => {
                  const nextTone =
                    b.props.tone === "info"
                      ? "tip"
                      : b.props.tone === "tip"
                        ? "warn"
                        : "info";
                  const nextIcon =
                    nextTone === "warn"
                      ? "⚠️"
                      : nextTone === "tip"
                        ? "💡"
                        : "📌";
                  return {
                    ...b,
                    props: { ...b.props, tone: nextTone, icon: nextIcon },
                  };
                })
              }
              className="text-lg"
            >
              {block.props.icon ?? "💡"}
            </button>
            <div className="min-w-0 flex-1">
              {renderEditableOrRich(
                "text-sm leading-relaxed text-ink",
                "Önemli vurgu notu...",
              )}
            </div>
          </div>
        ) : block.type === "QUOTE" ? (
          <blockquote className="border-l-4 border-accent py-1 pl-4">
            {renderEditableOrRich(
              "text-sm italic text-ink-muted",
              "Alıntı metni...",
            )}
            {block.props.sourceTitle ? (
              <p className="mt-1 text-xs font-semibold text-accent">
                — {block.props.sourceTitle}
                {block.props.pageNumber ? ` (s. ${block.props.pageNumber})` : ""}
              </p>
            ) : null}
          </blockquote>
        ) : block.type === "MATH" ? (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2 pb-2 text-xs text-ink-muted">
              <span className="font-bold uppercase tracking-wider text-accent">
                ∑ Matematik Formülü (LaTeX)
              </span>
              <button
                type="button"
                onClick={() => setEditingCodePreview((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-card px-2 py-1 font-semibold hover:text-ink"
              >
                {editingCodePreview ? (
                  <>
                    <Eye className="h-3 w-3" /> Gizle
                  </>
                ) : (
                  <>
                    <Code2 className="h-3 w-3" /> LaTeX Düzenle
                  </>
                )}
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl bg-canvas/70 py-4 px-3 text-center">
              <LatexMathView latex={block.content} displayMode />
            </div>

            {isFocused || editingCodePreview || !block.content.trim() ? (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {MATH_SNIPPETS.map((sn) => (
                    <button
                      key={sn.label}
                      type="button"
                      onClick={() =>
                        onUpdateBlock(block.id, (b) => ({
                          ...b,
                          content: b.content
                            ? `${b.content} ${sn.tex}`
                            : sn.tex,
                        }))
                      }
                      className="rounded-lg bg-card px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-accent"
                    >
                      + {sn.label}
                    </button>
                  ))}
                </div>
                <AutoResizeTextarea
                  inputRef={bindRef}
                  onFocus={() => onFocusBlock(block.id)}
                  value={block.content}
                  onChange={(e) =>
                    onUpdateBlock(block.id, (b) => ({
                      ...b,
                      content: e.target.value,
                    }))
                  }
                  placeholder="\frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
                  className="rounded-xl border border-line bg-canvas p-2.5 font-mono text-xs text-ink"
                />
              </div>
            ) : null}
          </div>
        ) : block.type === "DIAGRAM" ? (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-accent">
                Akış Diyagramı (Mermaid)
              </span>
              <button
                type="button"
                onClick={() => setEditingCodePreview((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-card px-2 py-1 font-semibold text-ink-muted hover:text-ink"
              >
                {editingCodePreview ? "Kodu Gizle" : "Diyagram Kodunu Düzenle"}
              </button>
            </div>

            <MermaidSvgPreview code={block.content} />

            {editingCodePreview || !block.content.trim() ? (
              <div className="mt-2.5">
                <AutoResizeTextarea
                  inputRef={bindRef}
                  onFocus={() => onFocusBlock(block.id)}
                  value={block.content}
                  onChange={(e) =>
                    onUpdateBlock(block.id, (b) => ({
                      ...b,
                      content: e.target.value,
                    }))
                  }
                  placeholder={
                    "graph LR\n  A[Başla] --> B{Koşul}\n  B -->|Evet| C((Sonuç))"
                  }
                  className="rounded-xl border border-line bg-canvas p-2.5 font-mono text-xs text-ink"
                />
              </div>
            ) : null}
          </div>
        ) : block.type === "IMAGE" ? (
          <div className="rounded-2xl border border-line bg-surface p-3">
            {block.props.mediaFile ? (
              <div className="space-y-2">
                <div className="flex justify-end gap-1 text-[11px]">
                  {(
                    [
                      { id: "sm", label: "Küçük" },
                      { id: "md", label: "Orta" },
                      { id: "full", label: "Tam" },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock(block.id, (b) => ({
                          ...b,
                          props: { ...b.props, imageWidth: w.id },
                        }))
                      }
                      className={cn(
                        "rounded-md px-2 py-0.5 font-bold",
                        (block.props.imageWidth ?? "md") === w.id
                          ? "bg-accent text-ink-on"
                          : "bg-card text-ink-muted hover:text-ink",
                      )}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <div
                  className={cn(
                    "mx-auto overflow-hidden rounded-xl border border-line bg-canvas",
                    block.props.imageWidth === "sm"
                      ? "max-w-xs"
                      : block.props.imageWidth === "full"
                        ? "w-full"
                        : "max-w-xl",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/notes/media/${block.props.mediaFile}`}
                    alt={block.props.caption || "Not görseli"}
                    className="h-auto w-full object-contain"
                  />
                </div>
                <input
                  type="text"
                  value={block.props.caption ?? block.content}
                  onChange={(e) =>
                    onUpdateBlock(block.id, (b) => ({
                      ...b,
                      content: e.target.value,
                      props: { ...b.props, caption: e.target.value },
                    }))
                  }
                  placeholder="Görsel açıklaması ekleyin..."
                  className="w-full bg-transparent text-center text-xs text-ink-muted focus:text-ink focus:outline-none"
                />
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-canvas/60 p-6 text-center hover:border-accent">
                <ImagePlus className="h-7 w-7 text-accent" />
                <span className="text-xs font-bold text-ink">
                  Görsel Seçin veya Sayfada Doğrudan Ctrl+V Yapıştırın
                </span>
                <span className="text-[11px] text-ink-muted">
                  PNG, JPEG, WEBP, GIF • En fazla 8 MB • Cihazınızda yerel saklanır
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadImageFile(f, block.id);
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>
        ) : block.type === "WHITEBOARD" ? (
          <LazyWhiteboardBlock
            strokes={block.props.strokes ?? []}
            title={block.content}
            onChange={(nextStrokes, nextTitle) =>
              onUpdateBlock(block.id, (b) => ({
                ...b,
                content: nextTitle !== undefined ? nextTitle : b.content,
                props: { ...b.props, strokes: nextStrokes },
              }))
            }
          />
        ) : block.type === "DATABASE" ? (
          <LazyDatabaseKanbanBlock
            title={block.content}
            view={block.props.dbView ?? "kanban"}
            items={block.props.dbItems ?? []}
            onChange={(patch) =>
              onUpdateBlock(block.id, (b) => ({
                ...b,
                content: patch.title !== undefined ? patch.title : b.content,
                props: {
                  ...b.props,
                  ...(patch.dbView ? { dbView: patch.dbView } : {}),
                  ...(patch.dbItems ? { dbItems: patch.dbItems } : {}),
                },
              }))
            }
          />
        ) : block.type === "CODE" ? (
          <div className="rounded-xl border border-line bg-canvas p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted">
              <input
                type="text"
                value={block.props.language ?? "typescript"}
                onFocus={() => onFocusBlock(block.id)}
                onChange={(e) =>
                  onUpdateBlock(block.id, (b) => ({
                    ...b,
                    props: {
                      ...b.props,
                      language: e.target.value.slice(0, 24),
                    },
                  }))
                }
                aria-label="Kod dili"
                className="w-28 rounded bg-surface px-2 py-0.5 font-mono text-xs text-accent focus:outline-none"
              />
              <span>Enter yeni satır</span>
            </div>
            <AutoResizeTextarea
              inputRef={bindRef}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              placeholder="// Kod bloğu..."
              className="font-mono text-xs leading-relaxed text-ink"
            />
          </div>
        ) : block.type === "TABLE" ? (
          <div className="overflow-x-auto rounded-xl border border-line bg-surface p-2">
            <table className="w-full border-collapse text-left text-xs">
              <tbody>
                {(
                  block.props.rows ?? [
                    ["Kavram", "Açıklama"],
                    ["", ""],
                  ]
                ).map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={cn(
                      "border-b border-line last:border-b-0",
                      rIdx === 0 && "bg-surface-elevated font-bold",
                    )}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="border-r border-line p-1.5 last:border-r-0"
                      >
                        <input
                          type="text"
                          value={cell}
                          onFocus={() => onFocusBlock(block.id)}
                          onChange={(e) => {
                            const baseRows = block.props.rows ?? [
                              ["Kavram", "Açıklama"],
                              ["", ""],
                            ];
                            const nextRows = baseRows.map((r, ri) =>
                              ri === rIdx
                                ? r.map((val, ci) =>
                                    ci === cIdx ? e.target.value : val,
                                  )
                                : r,
                            );
                            onUpdateBlock(block.id, (b) => ({
                              ...b,
                              props: { ...b.props, rows: nextRows },
                            }));
                          }}
                          placeholder={rIdx === 0 ? "Başlık" : "Değer..."}
                          className="w-full bg-transparent text-ink focus:outline-none"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const rows = block.props.rows ?? [["Kavram", "Açıklama"]];
                  const cols = rows[0]?.length ?? 2;
                  if (rows.length >= 60) return;
                  onUpdateBlock(block.id, (b) => ({
                    ...b,
                    props: {
                      ...b.props,
                      rows: [...rows, Array.from({ length: cols }, () => "")],
                    },
                  }));
                }}
                className="rounded-lg bg-card px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                + Satır Ekle
              </button>
              <button
                type="button"
                onClick={() => {
                  const rows = block.props.rows ?? [["Kavram", "Açıklama"]];
                  if ((rows[0]?.length ?? 2) >= 8) return;
                  onUpdateBlock(block.id, (b) => ({
                    ...b,
                    props: {
                      ...b.props,
                      rows: rows.map((r, ri) => [
                        ...r,
                        ri === 0 ? "Sütun" : "",
                      ]),
                    },
                  }));
                }}
                className="rounded-lg bg-card px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                + Sütun Ekle
              </button>
            </div>
          </div>
        ) : block.type === "DIVIDER" ? (
          <div className="py-3">
            <hr className="border-line" />
          </div>
        ) : block.type === "STUDY_SET_EMBED" ? (
          <EmbeddedStudySetCard
            setSummary={block.embeddedSet}
            fallbackTitle={block.props.setTitle ?? block.content}
            linkedSetId={block.linkedSetId}
          />
        ) : (
          renderEditableOrRich(
            "text-sm leading-relaxed text-ink",
            index === 0
              ? "Yazmaya başlayın, '/' ile blok ekleyin, '[[' ile sayfa bağlayın veya Ctrl+V ile görsel yapıştırın..."
              : "Komutlar için '/' yazın, metin seçip fosforlu kalem kullanın...",
          )
        )}

        {/* [[Sayfa Bağlantısı]] Otomatik Tamamlama Menüsü */}
        {wikiQuery !== null ? (
          <div className="absolute left-0 top-9 z-40 w-72 max-w-[85vw] rounded-2xl border border-line bg-surface-elevated p-1.5 shadow-card">
            <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Sayfaya Bağlantı Ver ([[...]])
            </p>
            {wikiMatches.map((pg) => (
              <button
                key={pg.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => completeWikiLink(pg.title)}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold text-ink hover:bg-card"
              >
                <span>{pg.icon}</span>
                <span className="truncate">{pg.title}</span>
              </button>
            ))}
            {wikiQuery.trim().length > 0 ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => completeWikiLink(wikiQuery.trim())}
                className="mt-1 flex w-full items-center gap-2 rounded-xl border-t border-line px-2.5 py-1.5 text-left text-xs font-bold text-accent hover:bg-card"
              >
                <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  &ldquo;{wikiQuery.trim()}&rdquo; bağlantısı ekle
                </span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Slash (/) Açılır Komut Menüsü */}
        {isSlashOpen ? (
          <div
            role="listbox"
            aria-label="Blok komut menüsü"
            className="absolute left-0 top-9 z-40 max-h-72 w-80 max-w-[85vw] overflow-y-auto rounded-2xl border border-line bg-surface-elevated p-1.5 shadow-card"
          >
            <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Blok Türü Seçin (↑/↓ + Enter)
            </p>
            {slashCommands.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-ink-muted">
                Eşleşen blok bulunamadı.
              </p>
            ) : (
              slashCommands.map((cmd, cmdIdx) => {
                const IconComp = cmd.icon;
                const selected = cmdIdx === slashActiveIdx;
                return (
                  <button
                    key={cmd.type}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onApplySlash(block.id, cmd)}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                      selected ? "bg-accent/20 text-ink" : "hover:bg-card",
                    )}
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
                      <IconComp className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">{cmd.label}</p>
                      <p className="truncate text-[11px] text-ink-muted">
                        {cmd.hint}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        ) : null}
      </div>

      {/* Sağ Blok Silme Düğmesi */}
      <button
        type="button"
        title="Bloğu sil"
        aria-label="Bloğu sil"
        onClick={() => onRemoveBlock(block.id, index)}
        className={cn(
          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-status-repeat",
          controlsVisibility,
        )}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
});
