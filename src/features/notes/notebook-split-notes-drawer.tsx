"use client";

import * as React from "react";
import { FilePlus2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import {
  createNotePageAction,
  getNotePageDetailAction,
  listUserNotePagesAction,
} from "./actions";
import { NoteWorkspaceView } from "./note-workspace-view";
import type { NotePageDetail, NotePageTreeItem } from "./service";

interface NotebookSplitNotesDrawerProps {
  notebookId: string;
  notebookTitle: string;
  onClose: () => void;
}

export function NotebookSplitNotesDrawer({
  notebookId,
  notebookTitle,
  onClose,
}: NotebookSplitNotesDrawerProps) {
  const { notify } = useToast();
  const [pages, setPages] = React.useState<NotePageTreeItem[]>([]);
  const [activeDetail, setActiveDetail] = React.useState<NotePageDetail | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);

  const loadPageDetail = React.useCallback(
    async (pageId: string) => {
      setLoading(true);
      const [res, listRes] = await Promise.all([
        getNotePageDetailAction(pageId),
        listUserNotePagesAction(),
      ]);
      setLoading(false);
      if (listRes.ok) setPages(listRes.data);
      if (!res.ok) {
        notify(res.error, "error");
        return;
      }
      setActiveDetail(res.data);
    },
    [notify],
  );

  const handleCreateLinkedPage = React.useCallback(async () => {
    setLoading(true);
    const created = await createNotePageAction({
      title: `${notebookTitle} — Çalışma Notlarım`.slice(0, 150),
      icon: "📘",
      notebookId,
    });
    if (!created.ok) {
      setLoading(false);
      notify(created.error, "error");
      return;
    }
    const listRes = await listUserNotePagesAction();
    if (listRes.ok) setPages(listRes.data);
    await loadPageDetail(created.data.id);
  }, [loadPageDetail, notebookId, notebookTitle, notify]);

  React.useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      setLoading(true);
      const listRes = await listUserNotePagesAction();
      if (!mounted) return;
      if (!listRes.ok) {
        setLoading(false);
        notify(listRes.error, "error");
        return;
      }
      setPages(listRes.data);
      const linked =
        listRes.data.find((p) => p.notebookId === notebookId) ??
        listRes.data[0];
      if (linked) {
        const det = await getNotePageDetailAction(linked.id);
        if (!mounted) return;
        setLoading(false);
        if (det.ok) setActiveDetail(det.data);
      } else {
        setLoading(false);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [notebookId, notify]);

  return (
    <Card className="flex max-h-[82vh] flex-col overflow-hidden border-accent/40 p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <select
            value={activeDetail?.id ?? ""}
            onChange={(e) => {
              if (e.target.value) void loadPageDetail(e.target.value);
            }}
            aria-label="Yan yana çalışılacak not sayfası"
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink focus:border-accent focus:outline-none"
          >
            {pages.length === 0 ? (
              <option value="">Henüz not sayfası yok</option>
            ) : (
              pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.title}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            title="Bu deftere bağlı yeni not sayfası aç"
            onClick={() => void handleCreateLinkedPage()}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-accent/15 px-2.5 py-1.5 text-xs font-bold text-accent hover:bg-accent/25"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Yeni
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Yan yana not panelini kapat"
          className="rounded-lg p-1 text-ink-muted hover:bg-card hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-xs text-ink-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent" />
            Not sayfası yükleniyor...
          </div>
        ) : activeDetail ? (
          <NoteWorkspaceView
            initialPage={activeDetail}
            allPages={pages}
            compact
            onNavigatePageInSplit={(pid) => void loadPageDetail(pid)}
          />
        ) : (
          <div className="py-10 text-center">
            <p className="text-xs text-ink-muted">
              PDF okurken aynı ekranda blok notları tutmak için yeni bir sayfa başlatın.
            </p>
            <Button
              size="sm"
              className="mt-3"
              onClick={() => void handleCreateLinkedPage()}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Bu Defter İçin Not Sayfası Aç
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
