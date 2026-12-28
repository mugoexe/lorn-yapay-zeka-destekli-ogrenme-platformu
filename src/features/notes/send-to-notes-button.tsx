"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  listUserNotePagesAction,
  sendNotebookEntryToNotesAction,
} from "./actions";
import type { NotePageTreeItem } from "./service";

interface SendToNotesButtonProps {
  notebookId: string;
  notebookTitle: string;
  entryLabel: string;
  markdownContent: string;
  citations?: Array<{
    refNumber: number;
    sourceTitle: string;
    pageNumber: number;
  }>;
}

export function SendNotebookEntryToNotesButton({
  notebookId,
  notebookTitle,
  entryLabel,
  markdownContent,
  citations,
}: SendToNotesButtonProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<"new" | "existing">("new");
  const [pages, setPages] = React.useState<NotePageTreeItem[]>([]);
  const [loadingPages, setLoadingPages] = React.useState(false);
  const [targetPageId, setTargetPageId] = React.useState("");
  const [newPageTitle, setNewPageTitle] = React.useState(
    `${notebookTitle} — ${entryLabel}`.slice(0, 140),
  );
  const [submitting, setSubmitting] = React.useState(false);

  async function handleOpen() {
    setOpen(true);
    setLoadingPages(true);
    const res = await listUserNotePagesAction();
    setLoadingPages(false);
    if (res.ok) {
      setPages(res.data);
      if (res.data.length > 0 && !targetPageId) {
        setTargetPageId(res.data[0]!.id);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "existing" && !targetPageId) {
      notify("Lütfen eklenecek bir not sayfası seçin.", "error");
      return;
    }
    setSubmitting(true);
    const res = await sendNotebookEntryToNotesAction({
      notebookId,
      targetPageId: mode === "existing" ? targetPageId : null,
      newPageTitle: mode === "new" ? newPageTitle.trim() : undefined,
      markdownContent,
      entryLabel,
      citations: citations?.slice(0, 40).map((c) => ({
        refNumber: c.refNumber,
        sourceTitle: c.sourceTitle,
        pageNumber: c.pageNumber,
      })),
    });
    setSubmitting(false);

    if (!res.ok) {
      notify(res.error, "error");
      return;
    }

    setOpen(false);
    notify(
      `"${res.data.pageTitle}" sayfasına ${res.data.addedBlockCount} blok aktarıldı.`,
      "success",
    );
    router.push(`/notes/${res.data.pageId}`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleOpen()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:text-accent"
      >
        <FileText className="h-3.5 w-3.5" />
        Not Sayfasına Aktar
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Not Sayfasına Blok Olarak Aktar"
        description="Bu özet veya yanıt başlıkları, listeleri, tabloları ve kaynak atıflarıyla birlikte kişisel blok sayfanıza dönüştürülür."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-1">
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                mode === "new"
                  ? "bg-accent text-ink-on"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Yeni Not Sayfası Aç
            </button>
            <button
              type="button"
              disabled={!loadingPages && pages.length === 0}
              onClick={() => setMode("existing")}
              className={`rounded-lg py-2 text-xs font-bold transition-colors disabled:opacity-40 ${
                mode === "existing"
                  ? "bg-accent text-ink-on"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Mevcut Sayfaya Ekle ({pages.length})
            </button>
          </div>

          {mode === "new" ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                Yeni Sayfa Başlığı
              </label>
              <Input
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                required
              />
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                Hedef Not Sayfası
              </label>
              <select
                value={targetPageId}
                onChange={(e) => setTargetPageId(e.target.value)}
                className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon} {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              İptal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Aktarılıyor..." : "Aktar ve Sayfayı Aç"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
