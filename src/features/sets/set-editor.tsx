"use client";

import { Pager, PAGE_SIZE } from "./pager";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, FileSpreadsheet, Loader2, Plus, Trash2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { FlashcardDraft, SetVisibility } from "@/features/library/schemas";
import { parseBulkCards } from "@/features/sets/bulk-import";
import { createStudySetAction, updateStudySetAction } from "@/features/sets/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface OptionItem {
  id: string;
  name: string;
}

interface SetEditorProps {
  mode: "create" | "edit";
  setId?: string;
  initialTitle?: string;
  initialDescription?: string;
  initialVisibility?: SetVisibility;
  initialFolderId?: string | null;
  initialClassId?: string | null;
  initialCards?: FlashcardDraft[];
  folders: OptionItem[];
  classes: OptionItem[];
}

interface CardRow extends FlashcardDraft {
  localId: string;
}

function makeEmptyRow(): CardRow {
  return {
    localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    term: "",
    definition: "",
    hint: "",
  };
}

export function SetEditor({
  mode,
  setId,
  initialTitle = "",
  initialDescription = "",
  initialVisibility = "PRIVATE",
  initialFolderId = null,
  initialClassId = null,
  initialCards,
  folders,
  classes,
}: SetEditorProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [title, setTitle] = React.useState(initialTitle);
  const [description, setDescription] = React.useState(initialDescription);
  const [visibility, setVisibility] = React.useState<SetVisibility>(initialVisibility);
  const [folderId, setFolderId] = React.useState<string>(initialFolderId ?? "");
  const [classId, setClassId] = React.useState<string>(initialClassId ?? "");
  const [rows, setRows] = React.useState<CardRow[]>(() =>
    initialCards && initialCards.length > 0
      ? initialCards.map((c, idx) => ({ ...c, localId: `init-${idx}` }))
      : [makeEmptyRow(), makeEmptyRow()],
  );
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [requestedPage, setPage] = React.useState(0);
  const page = Math.min(requestedPage, Math.floor((rows.length - 1) / PAGE_SIZE));
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [bulkText, setBulkText] = React.useState("");

  function updateRow(localId: string, field: keyof FlashcardDraft, value: string) {
    setRows((prev) => prev.map((r) => (r.localId === localId ? { ...r, [field]: value } : r)));
  }

  function moveRow(index: number, delta: -1 | 1) {
    setPage(Math.floor((index + delta) / PAGE_SIZE));
    setRows((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const current = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = current;
      return copy;
    });
  }

  function removeRow(localId: string) {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.localId !== localId)));
  }

  function handleApplyBulkImport() {
    if (!bulkText.trim()) return;
    const { cards, skippedLines } = parseBulkCards({ rawText: bulkText, delimiter: "auto" });
    if (cards.length === 0) {
      notify("Geçerli terim-tanım satırı bulunamadı.", "error");
      return;
    }

    const importedRows: CardRow[] = cards.map((c, idx) => ({
      ...c,
      localId: `bulk-${Date.now()}-${idx}`,
    }));

    setRows((prev) => {
      const nonEmpty = prev.filter((r) => r.term.trim() || r.definition.trim());
      return [...nonEmpty, ...importedRows];
    });
    setBulkText("");
    setBulkOpen(false);
    notify(
      skippedLines.length > 0
        ? `${cards.length} kart eklendi (${skippedLines.length} eksik satır atlandı).`
        : `${cards.length} kart başarıyla sete eklendi.`,
      "success",
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const incomplete = rows.findIndex(
      (r) => Boolean(r.term.trim()) !== Boolean(r.definition.trim()),
    );
    if (incomplete >= 0) {
      setPage(Math.floor(incomplete / PAGE_SIZE));
      setError(incomplete + 1 + ". kartın terimini ve tanımını tamamlayın.");
      return;
    }
    const cardsPayload = rows
      .filter((r) => r.term.trim() || r.definition.trim())
      .map(({ id, term, definition, hint }) => ({ id, term, definition, hint }));

    if (cardsPayload.length === 0) {
      setError("Lütfen en az bir kartın terim ve tanım alanını doldurun.");
      return;
    }

    setSaving(true);
    const payload = {
      ...(mode === "edit" && setId ? { id: setId } : {}),
      title,
      description,
      visibility,
      folderId: folderId || null,
      classId: classId || null,
      cards: cardsPayload,
    };

    const res =
      mode === "edit" ? await updateStudySetAction(payload) : await createStudySetAction(payload);
    setSaving(false);

    if (!res.ok || !res.data?.id) {
      setError(res.error ?? "Kayıt işlemi başarısız oldu.");
      return;
    }

    notify(mode === "edit" ? "Set güncellendi." : "Yeni bilgi kartı seti oluşturuldu.", "success");
    router.push(`/sets/${res.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
          {mode === "edit" ? tr.sets.editHeading : tr.sets.createHeading}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setBulkOpen(true)}>
            <FileSpreadsheet className="h-4 w-4 text-accent" />
            {tr.sets.bulkImportBtn}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {mode === "edit" ? tr.sets.saveUpdateBtn : tr.sets.saveCreateBtn}
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-status-repeat/40 bg-status-repeat/15 px-4 py-3 text-sm text-status-repeat"
        >
          {error}
        </div>
      ) : null}

      <Card className="space-y-4 bg-surface-elevated p-5">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink-muted">{tr.sets.titleLabel}</span>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tr.sets.titlePlaceholder}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink-muted">{tr.sets.descLabel}</span>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={tr.sets.descPlaceholder}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">{tr.sets.visibilityLabel}</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as SetVisibility)}
              className="flex min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
            >
              <option value="PRIVATE">{tr.sets.visPrivate}</option>
              <option value="CLASS_ONLY">{tr.sets.visClass}</option>
              <option value="PUBLIC">{tr.sets.visPublic}</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">{tr.sets.folderLabel}</span>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="flex min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
            >
              <option value="">{tr.sets.noFolder}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">{tr.sets.classLabel}</span>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="flex min-h-[44px] w-full rounded-xl border border-line bg-card px-3 text-sm text-ink"
            >
              <option value="">{tr.sets.noClass}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      <div className="space-y-3">
        <Pager page={page} count={rows.length} onChange={setPage} />
        {rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row, offset) => {
          const idx = page * PAGE_SIZE + offset;
          return (
            <Card key={row.localId} className="space-y-3 p-4">
              <div className="flex items-center justify-between border-b border-line pb-2">
                <span className="text-xs font-bold tabular-nums text-ink-muted">
                  Kart {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Yukarı taşı"
                    disabled={idx === 0}
                    onClick={() => moveRow(idx, -1)}
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Aşağı taşı"
                    disabled={idx === rows.length - 1}
                    onClick={() => moveRow(idx, 1)}
                    className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Kartı sil"
                    disabled={rows.length <= 1}
                    onClick={() => removeRow(row.localId)}
                    className="rounded-lg p-1.5 text-status-repeat hover:bg-status-repeat/15 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-ink">{tr.sets.termLabel}</span>
                  <textarea
                    rows={3}
                    className="block w-full resize-y rounded-xl border border-line bg-card px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-muted hover:border-accent/50 focus:border-accent"
                    value={row.term}
                    onChange={(e) => updateRow(row.localId, "term", e.target.value)}
                    placeholder="Örn. Precision (Kesinlik)"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-sm font-semibold text-ink">{tr.sets.defLabel}</span>
                  <textarea
                    rows={3}
                    className="block w-full resize-y rounded-xl border border-line bg-card px-4 py-3 text-base leading-relaxed text-ink placeholder:text-ink-muted hover:border-accent/50 focus:border-accent"
                    value={row.definition}
                    onChange={(e) => updateRow(row.localId, "definition", e.target.value)}
                    placeholder="Örn. TP / (TP + FP)"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-muted">{tr.sets.hintLabel}</span>
                <Input
                  value={row.hint}
                  onChange={(e) => updateRow(row.localId, "hint", e.target.value)}
                  placeholder="Örn. Yanlış alarmın maliyetli olduğu durumlarda önceliklidir"
                />
              </label>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <Button
          variant="secondary"
          onClick={() => {
            setPage(Math.floor(rows.length / PAGE_SIZE));
            setRows((prev) => [...prev, makeEmptyRow()]);
          }}
        >
          <Plus className="h-4 w-4" />
          {tr.sets.addCardBtn}
        </Button>
        <Button type="submit" variant="primary" size="lg" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {mode === "edit" ? tr.sets.saveUpdateBtn : tr.sets.saveCreateBtn}
        </Button>
      </div>

      <Dialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        title={tr.sets.bulkImportTitle}
        description={tr.sets.bulkImportHint}
        className="max-w-2xl"
      >
        <div className="space-y-4">
          <textarea
            rows={7}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={tr.sets.bulkImportPlaceholder}
            aria-label={tr.sets.bulkImportTitle}
            className="w-full rounded-xl border border-line bg-card p-3.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setBulkOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button variant="primary" onClick={handleApplyBulkImport}>
              {tr.sets.bulkApplyBtn}
            </Button>
          </div>
        </div>
      </Dialog>
    </form>
  );
}
