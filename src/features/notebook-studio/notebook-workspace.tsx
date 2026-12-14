"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Bookmark,
  Copy,
  FileText,
  Loader2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import type { CitationItem } from "@/server/ai/provider";
import type {
  NotebookMessageItem,
  NotebookSourceMeta,
} from "@/features/notebook-studio/service";
import {
  askNotebookQuestionAction,
  deleteNotebookSourceAction,
  generateNotebookSummaryAction,
  toggleAllNotebookSourcesAction,
  toggleMessageSavedNoteAction,
  toggleNotebookSourceAction,
} from "@/features/notebook-studio/actions";
import { SourcesPanel } from "@/features/notebook-studio/sources-panel";
import { CitationRichText } from "@/features/notebook-studio/citation-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

interface NotebookWorkspaceProps {
  notebookId: string;
  title: string;
  description: string | null;
  canEdit: boolean;
  initialSources: NotebookSourceMeta[];
  initialMessages: NotebookMessageItem[];
}

export function NotebookWorkspace({
  notebookId,
  title,
  description,
  canEdit,
  initialSources,
  initialMessages,
}: NotebookWorkspaceProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [sources, setSources] = React.useState<NotebookSourceMeta[]>(initialSources);
  const [messages, setMessages] = React.useState<NotebookMessageItem[]>(initialMessages);
  const [question, setQuestion] = React.useState("");
  const [busyMode, setBusyMode] = React.useState<"SUMMARY" | "QA" | null>(null);
  const [activeCitation, setActiveCitation] = React.useState<CitationItem | null>(null);
  const [feedbackMap, setFeedbackMap] = React.useState<Record<string, "up" | "down">>({});
  const [mobilePane, setMobilePane] = React.useState<"sources" | "chat" | "studio">("chat");

  React.useEffect(() => {
    setSources(initialSources);
  }, [initialSources]);

  const selectedCount = React.useMemo(
    () => sources.filter((s) => s.isSelected).length,
    [sources],
  );

  const savedNotes = React.useMemo(
    () => messages.filter((m) => m.isSavedNote),
    [messages],
  );

  async function handleToggleSource(sourceId: string, nextSelected: boolean) {
    setSources((prev) =>
      prev.map((s) => (s.id === sourceId ? { ...s, isSelected: nextSelected } : s)),
    );
    if (!canEdit) return;
    await toggleNotebookSourceAction({ notebookId, sourceId, isSelected: nextSelected });
  }

  async function handleToggleAll(nextSelected: boolean) {
    setSources((prev) => prev.map((s) => ({ ...s, isSelected: nextSelected })));
    if (!canEdit) return;
    await toggleAllNotebookSourcesAction({ notebookId, isSelected: nextSelected });
  }

  async function handleDeleteSource(sourceId: string) {
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
    const res = await deleteNotebookSourceAction({ notebookId, sourceId });
    if (!res.ok) {
      notify(res.error ?? "Kaynak silinemedi.", "error");
      router.refresh();
    }
  }

  async function handleGenerateSummary() {
    if (selectedCount === 0) {
      notify("Özet çıkarmak için sol panelden en az 1 kaynak seçin.", "error");
      return;
    }
    setBusyMode("SUMMARY");
    const res = await generateNotebookSummaryAction({ notebookId });
    setBusyMode(null);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Özet oluşturulamadı.", "error");
      return;
    }
    setMessages((prev) => [...prev, res.data!.message]);
    if (res.data.cacheHit) {
      notify("Özet SHA-256 önbelleğinden anında yüklendi.", "info");
    }
  }

  async function handleAskQuestion(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busyMode) return;
    if (selectedCount === 0) {
      notify("Soru sormak için sol panelden en az 1 kaynak seçin.", "error");
      return;
    }

    const tempUserMsg: NotebookMessageItem = {
      id: `local-u-${Date.now()}`,
      role: "USER",
      content: q,
      citations: [],
      isSavedNote: false,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setQuestion("");
    setBusyMode("QA");

    const res = await askNotebookQuestionAction({ notebookId, question: q });
    setBusyMode(null);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Yanıt alınamadı.", "error");
      return;
    }
    setMessages((prev) => [...prev, res.data!.message]);
  }

  async function handleToggleSaveNote(msg: NotebookMessageItem) {
    const nextSaved = !msg.isSavedNote;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, isSavedNote: nextSaved } : m)),
    );
    const res = await toggleMessageSavedNoteAction({
      notebookId,
      messageId: msg.id,
      isSavedNote: nextSaved,
    });
    if (!res.ok) {
      notify(res.error ?? "Not kaydı güncellenemedi.", "error");
      return;
    }
    notify(nextSaved ? "Yanıt notlara kaydedildi." : "Notlardan çıkarıldı.", "success");
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <h1 className="text-xl font-extrabold text-ink sm:text-2xl">{title}</h1>
          {description ? <p className="text-xs text-ink-muted">{description}</p> : null}
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={busyMode !== null || selectedCount === 0}
          onClick={handleGenerateSummary}
        >
          {busyMode === "SUMMARY" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {tr.notebook.summarizeSelectedBtn}
        </Button>
      </div>

      {/* Mobil / Tablet Sekme Geçişi (< 1024px) */}
      <div className="grid grid-cols-3 gap-2 lg:hidden">
        {(
          [
            ["sources", `Kaynaklar (${selectedCount})`],
            ["chat", "Özet & Sohbet"],
            ["studio", `Studio & Notlar (${savedNotes.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMobilePane(key)}
            className={cn(
              "min-h-[40px] rounded-xl border text-xs font-bold",
              mobilePane === key
                ? "border-accent bg-accent-subtle text-ink"
                : "border-line bg-surface text-ink-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 3 Sütunlu Google NotebookLM Çalışma Alanı (Referans Görsel 5) */}
      <div className="grid min-h-[72vh] gap-4 lg:grid-cols-12">
        <div className={cn("lg:col-span-3", mobilePane !== "sources" && "hidden lg:block")}>
          <SourcesPanel
            notebookId={notebookId}
            canEdit={canEdit}
            sources={sources}
            onToggleSource={handleToggleSource}
            onToggleAll={handleToggleAll}
            onDeleteSource={handleDeleteSource}
            onSourceAdded={() => router.refresh()}
          />
        </div>

        {/* Orta Sütun: Atıflı Ders Özeti & RAG Sohbet */}
        <section
          aria-label="Atıflı özet ve sohbet alanı"
          className={cn(
            "flex flex-col justify-between rounded-2xl border border-line bg-studio p-4 sm:p-6 lg:col-span-6",
            mobilePane !== "chat" && "hidden lg:flex",
          )}
        >
          <div className="max-h-[58vh] flex-1 space-y-5 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="py-16 text-center">
                <Sparkles className="mx-auto h-10 w-10 text-accent" />
                <h2 className="mt-3 text-lg font-bold text-ink">
                  Kaynak Temelli Ders Sentezine Hazır
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
                  Sol panelden PDF kaynaklarınızı seçin, üstteki özet butonuna tıklayın veya aşağıdan
                  kaynaklarınıza doğrudan soru sorun.
                </p>
              </div>
            ) : (
              messages.map((msg) =>
                msg.role === "USER" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-accent px-4 py-2.5 text-sm font-medium text-ink">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <article
                    key={msg.id}
                    className="space-y-3 rounded-2xl border border-line bg-studio-tile p-4 sm:p-5"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant={msg.role === "SUMMARY" ? "accent" : "default"}>
                        {msg.role === "SUMMARY" ? "Atıflı Ders Özeti" : "Kaynak Yanıtı"}
                      </Badge>
                      {msg.isSavedNote ? (
                        <Badge variant="success">{tr.notebook.savedInNotesBadge}</Badge>
                      ) : null}
                    </div>

                    <CitationRichText
                      content={msg.content}
                      citations={msg.citations}
                      onSelectCitation={setActiveCitation}
                    />

                    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleSaveNote(msg)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                          msg.isSavedNote
                            ? "bg-status-easy/20 text-status-easy"
                            : "bg-surface text-ink-muted hover:text-ink",
                        )}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        {tr.notebook.saveToNotesBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(msg.content);
                          notify("Metin panoya kopyalandı.", "info");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {tr.notebook.copyBtn}
                      </button>
                      <button
                        type="button"
                        aria-label="Faydalı yanıt"
                        onClick={() => setFeedbackMap((p) => ({ ...p, [msg.id]: "up" }))}
                        className={cn(
                          "rounded-lg p-1.5",
                          feedbackMap[msg.id] === "up" ? "text-status-easy" : "text-ink-muted",
                        )}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Faydasız yanıt"
                        onClick={() => setFeedbackMap((p) => ({ ...p, [msg.id]: "down" }))}
                        className={cn(
                          "rounded-lg p-1.5",
                          feedbackMap[msg.id] === "down" ? "text-status-repeat" : "text-ink-muted",
                        )}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                ),
              )
            )}
          </div>

          <form onSubmit={handleAskQuestion} className="mt-4 pt-2">
            <div className="flex items-center gap-2 rounded-full border border-line bg-studio-tile px-4 py-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={tr.notebook.askPlaceholder}
                aria-label={tr.notebook.askPlaceholder}
                className="h-9 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-muted">
                {selectedCount} {tr.notebook.activeSourcesSuffix}
              </span>
              <button
                type="submit"
                disabled={busyMode !== null || question.trim().length < 3 || selectedCount === 0}
                aria-label="Soruyu gönder"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent text-ink transition-opacity disabled:opacity-40"
              >
                {busyMode === "QA" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Sağ Sütun: Studio Çerçevesi ve Kaydedilen Notlar */}
        <aside
          aria-label="Studio ve kaydedilen notlar"
          className={cn(
            "flex flex-col gap-4 rounded-2xl border border-line bg-studio p-4 lg:col-span-3",
            mobilePane !== "studio" && "hidden lg:flex",
          )}
        >
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-ink">{tr.notebook.studioHeading}</h2>
              <Badge variant="accent">Faz 7 Köprüsü</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {tr.library.studioTools.map((tool) => (
                <div
                  key={tool.id}
                  className="rounded-xl border border-line bg-studio-tile p-2.5 text-left"
                >
                  <p className="text-xs font-bold text-ink">{tool.title}</p>
                  <p className="mt-0.5 text-[10px] leading-tight text-ink-muted">{tool.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto border-t border-line pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              {tr.notebook.savedNotesHeading} ({savedNotes.length})
            </h3>
            {savedNotes.length === 0 ? (
              <p className="text-xs text-ink-muted">
                Özetlerin altındaki &ldquo;Notlara kaydet&rdquo; butonuyla önemli çıkarımları buraya
                sabitleyin.
              </p>
            ) : (
              savedNotes.map((note) => (
                <div
                  key={`saved-${note.id}`}
                  className="rounded-xl border border-line bg-studio-tile p-3 text-xs text-ink"
                >
                  <p className="line-clamp-4 whitespace-pre-line">{note.content}</p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {/* Tıklanabilir [1] Kaynak Atıf Önizleme Modalı */}
      <Dialog
        open={Boolean(activeCitation)}
        onOpenChange={(open) => !open && setActiveCitation(null)}
        title={tr.notebook.citationPreviewTitle}
        description={
          activeCitation
            ? `[${activeCitation.index}] ${activeCitation.sourceTitle} • Sayfa ${activeCitation.pageNumber}`
            : ""
        }
      >
        {activeCitation ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-accent">
              <FileText className="h-4 w-4" />
              <span className="font-bold">
                {activeCitation.sourceTitle} (Sayfa {activeCitation.pageNumber})
              </span>
            </div>
            <blockquote className="rounded-xl border border-line bg-card p-4 text-xs leading-relaxed text-ink">
              &ldquo;{activeCitation.excerpt}&rdquo;
            </blockquote>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

