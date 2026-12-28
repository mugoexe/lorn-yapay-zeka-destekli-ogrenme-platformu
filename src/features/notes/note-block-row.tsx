"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EmbeddedStudySetCard } from "./embedded-study-set-card";
import type { SlashCommandOption } from "./slash-commands";
import type { NoteBlockItem } from "./service";

function AutoResizeTextarea({
  value,
  onChange,
  onKeyDown,
  onFocus,
  placeholder,
  className,
  inputRef,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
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

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
      value={value}
      onFocus={onFocus}
      onChange={onChange}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent focus:outline-none",
        className,
      )}
    />
  );
}

interface NoteBlockRowProps {
  block: NoteBlockItem;
  index: number;
  totalBlocks: number;
  numberedOrder: number;
  isFocused: boolean;
  isSlashOpen: boolean;
  slashCommands: SlashCommandOption[];
  slashActiveIdx: number;
  onFocusBlock: (blockId: string) => void;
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
  onFocusBlock,
  onRegisterRef,
  onContentInput,
  onUpdateBlock,
  onKeyDown,
  onApplySlash,
  onInsertAfter,
  onMoveBlock,
  onRemoveBlock,
}: NoteBlockRowProps) {
  const controlsVisibility = cn(
    "transition-opacity",
    isFocused
      ? "opacity-100"
      : "opacity-0 focus-within:opacity-100 group-hover:opacity-100",
  );

  return (
    <div
      onClick={() => onFocusBlock(block.id)}
      className={cn(
        "group relative flex items-start gap-2 rounded-xl px-1.5 py-1 transition-colors hover:bg-surface/60",
        isFocused && "bg-surface/40",
      )}
    >
      {/* Sol Blok Kontrol Tutamacı (Mobil odakta ve masaüstü hover'da erişilebilir) */}
      <div className={cn("mt-0.5 flex shrink-0 items-center gap-0.5", controlsVisibility)}>
        <button
          type="button"
          title="Altına blok ekle"
          aria-label="Altına blok ekle"
          onClick={() => onInsertAfter(block.id)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Yukarı taşı"
          aria-label="Bloğu yukarı taşı"
          disabled={index === 0}
          onClick={() => onMoveBlock(index, -1)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink disabled:opacity-30"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Aşağı taşı"
          aria-label="Bloğu aşağı taşı"
          disabled={index === totalBlocks - 1}
          onClick={() => onMoveBlock(index, 1)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink disabled:opacity-30"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Blok Gövdesi */}
      <div className="relative min-w-0 flex-1">
        {block.type === "HEADING_1" ? (
          <AutoResizeTextarea
            inputRef={(el) => onRegisterRef(block.id, el)}
            onFocus={() => onFocusBlock(block.id)}
            value={block.content}
            onChange={(e) => onContentInput(block, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, block, index)}
            placeholder="Başlık 1"
            className="mt-2 text-2xl font-extrabold text-ink"
          />
        ) : block.type === "HEADING_2" ? (
          <AutoResizeTextarea
            inputRef={(el) => onRegisterRef(block.id, el)}
            onFocus={() => onFocusBlock(block.id)}
            value={block.content}
            onChange={(e) => onContentInput(block, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, block, index)}
            placeholder="Başlık 2"
            className="mt-1.5 text-xl font-bold text-ink"
          />
        ) : block.type === "HEADING_3" ? (
          <AutoResizeTextarea
            inputRef={(el) => onRegisterRef(block.id, el)}
            onFocus={() => onFocusBlock(block.id)}
            value={block.content}
            onChange={(e) => onContentInput(block, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, block, index)}
            placeholder="Başlık 3"
            className="mt-1 text-base font-bold text-ink"
          />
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
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, block, index)}
              placeholder="Yapılacak görev..."
              className={cn(
                "text-sm leading-relaxed text-ink",
                block.props.checked && "line-through text-ink-muted",
              )}
            />
          </div>
        ) : block.type === "BULLET_ITEM" ? (
          <div className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, block, index)}
              placeholder="Liste maddesi..."
              className="text-sm leading-relaxed text-ink"
            />
          </div>
        ) : block.type === "NUMBERED_ITEM" ? (
          <div className="flex items-start gap-2">
            <span className="mt-0.5 min-w-[20px] text-sm font-bold text-accent">
              {numberedOrder}.
            </span>
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, block, index)}
              placeholder="Sıralı adım..."
              className="text-sm leading-relaxed text-ink"
            />
          </div>
        ) : block.type === "TOGGLE" ? (
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-start gap-2">
              <button
                type="button"
                aria-label={block.props.collapsed ? "Cevabı göster" : "Cevabı gizle"}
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
                inputRef={(el) => onRegisterRef(block.id, el)}
                onFocus={() => onFocusBlock(block.id)}
                value={block.content}
                onChange={(e) => onContentInput(block, e.target.value)}
                onKeyDown={(e) => onKeyDown(e, block, index)}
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
                    nextTone === "warn" ? "⚠️" : nextTone === "tip" ? "💡" : "📌";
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
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, block, index)}
              placeholder="Önemli vurgu notu..."
              className="text-sm leading-relaxed text-ink"
            />
          </div>
        ) : block.type === "QUOTE" ? (
          <blockquote className="border-l-4 border-accent py-1 pl-4">
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
              onFocus={() => onFocusBlock(block.id)}
              value={block.content}
              onChange={(e) => onContentInput(block, e.target.value)}
              onKeyDown={(e) => onKeyDown(e, block, index)}
              placeholder="Alıntı metni..."
              className="text-sm italic text-ink-muted"
            />
            {block.props.sourceTitle ? (
              <p className="mt-1 text-xs font-semibold text-accent">
                — {block.props.sourceTitle}
                {block.props.pageNumber ? ` (s. ${block.props.pageNumber})` : ""}
              </p>
            ) : null}
          </blockquote>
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
                    props: { ...b.props, language: e.target.value.slice(0, 24) },
                  }))
                }
                aria-label="Kod dili"
                className="w-28 rounded bg-surface px-2 py-0.5 font-mono text-xs text-accent focus:outline-none"
              />
              <span>Enter yeni satır</span>
            </div>
            <AutoResizeTextarea
              inputRef={(el) => onRegisterRef(block.id, el)}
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
          <AutoResizeTextarea
            inputRef={(el) => onRegisterRef(block.id, el)}
            onFocus={() => onFocusBlock(block.id)}
            value={block.content}
            onChange={(e) => onContentInput(block, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, block, index)}
            placeholder={
              index === 0
                ? "Yazmaya başlayın veya blok seçmek için '/' tuşuna basın (İpucu: 'Kavram :: Tanım' otomatik kart adayı olur)..."
                : "Komutlar için '/' yazın..."
            }
            className="text-sm leading-relaxed text-ink"
          />
        )}

        {/* Slash (/) Açılır Komut Menüsü (ArrowUp / ArrowDown + Enter destekli) */}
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
