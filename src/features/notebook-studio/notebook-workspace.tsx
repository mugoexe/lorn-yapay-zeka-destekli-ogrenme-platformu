"use client";

import { streamQuestion, type Preview } from "./stream";
import { AnalysisView } from "./analysis-view";
import { Tutor } from "./tutor";
import * as React from "react";
import { LornMark } from "@/components/layout/lorn-mark";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Columns2,
  Copy,
  Loader2,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import type { CitationItem } from "@/server/ai/provider";
import type { NotebookMessageItem, NotebookSourceMeta } from "@/features/notebook-studio/service";
import type { StudioArtifactItem } from "@/features/notebook-studio/studio-service";
import {
  topicAction,
  deleteNotebookSourceAction,
  generateNotebookSummaryAction,
  toggleAllNotebookSourcesAction,
  toggleMessageSavedNoteAction,
  toggleNotebookSourceAction,
} from "@/features/notebook-studio/actions";
import { SourcesPanel } from "@/features/notebook-studio/sources-panel";
import { Evidence } from "./evidence";
import { CitationRichText } from "@/features/notebook-studio/citation-text";
import { Coverage } from "./coverage";
import { StudioPanel } from "@/features/notebook-studio/studio-panel";
import { SendNotebookEntryToNotesButton } from "@/features/notes/send-to-notes-button";
import { ShareResourceButton } from "@/features/social/share-resource-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

const LazyNotebookSplitNotesDrawer = dynamic(
  () =>
    import("@/features/notes/notebook-split-notes-drawer").then((m) => m.NotebookSplitNotesDrawer),
  { ssr: false },
);

interface NotebookWorkspaceProps {
  notebookId: string;
  title: string;
  description: string | null;
  canEdit: boolean;
  isAuthenticated: boolean;
  initialSources: NotebookSourceMeta[];
  initialNotes: NotebookMessageItem[];
  initialMessages: NotebookMessageItem[];
  initialArtifacts: StudioArtifactItem[];
}

export function NotebookWorkspace({
  notebookId,
  title,
  description,
  canEdit,
  isAuthenticated,
  initialSources,
  initialNotes,
  initialMessages,
  initialArtifacts,
}: NotebookWorkspaceProps) {
  const ongoing = React.useRef<AbortController | null>(null);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  React.useEffect(() => () => ongoing.current?.abort(), []);
  const router = useRouter();
  const { notify } = useToast();

  const [sources, setSources] = React.useState<NotebookSourceMeta[]>(initialSources);
  const conversation = React.useRef<HTMLDivElement>(null);
  const [messages, setMessages] = React.useState<NotebookMessageItem[]>(initialMessages);
  const [resetContext, reset] = React.useState(false);
  const [topics, updateTopics] = React.useState<{ topic: string; id: string; question: string }[]>(
    [],
  );
  const [topicId, selectTopic] = React.useState("");
  const [confirmClear, confirm] = React.useState(false);
  const [subject, remember] = React.useState<string | null>(null);
  const [summaryStyle, setSummaryStyle] = React.useState("detailed");
  const [question, setQuestion] = React.useState("");
  const [busyMode, setBusyMode] = React.useState<"SUMMARY" | "QA" | null>(null);
  const [activeCitation, setActiveCitation] = React.useState<CitationItem | null>(null);
  const [feedbackMap, setFeedbackMap] = React.useState<Record<string, "up" | "down">>({});
  const [mobilePane, setMobilePane] = React.useState<"sources" | "chat" | "studio">("chat");
  const [splitNotesOpen, setSplitNotesOpen] = React.useState(false);

  React.useEffect(() => {
    setSources(initialSources);
  }, [initialSources]);

  const selectedCount = React.useMemo(() => sources.filter((s) => s.isSelected).length, [sources]);

  React.useEffect(() => {
    const box = conversation.current;
    if (box && messages.length)
      box.scrollTop = (box.lastElementChild as HTMLElement)?.offsetTop - box.offsetTop || 0;
  }, [messages.length]);
  React.useEffect(() => {
    let active = true;
    updateTopics([]);
    selectTopic("");
    remember(null);
    confirm(false);
    if (isAuthenticated)
      void topicAction(notebookId).then((res) => {
        if (active) updateTopics(res.topics);
      });
    return () => {
      active = false;
    };
  }, [notebookId, initialSources, isAuthenticated]);
  const [savedNotes, setNotes] = React.useState(initialNotes);
  React.useEffect(() => setNotes(initialNotes), [initialNotes]);

  async function handleToggleSource(sourceId: string, nextSelected: boolean) {
    setSources((prev) =>
      prev.map((s) => (s.id === sourceId ? { ...s, isSelected: nextSelected } : s)),
    );
    if (!canEdit) return;
    const res = await toggleNotebookSourceAction({
      notebookId,
      sourceId,
      isSelected: nextSelected,
    });
    if (!res.ok) {
      notify(res.error ?? "Seçim kaydedilemedi.", "error");
      router.refresh();
    }
  }

  async function handleToggleAll(nextSelected: boolean) {
    setSources((prev) => prev.map((s) => ({ ...s, isSelected: nextSelected })));
    if (!canEdit) return;
    const res = await toggleAllNotebookSourcesAction({ notebookId, isSelected: nextSelected });
    if (!res.ok) {
      notify(res.error ?? "Seçim kaydedilemedi.", "error");
      router.refresh();
    }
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
    const res = await generateNotebookSummaryAction({ notebookId, summaryStyle });
    setBusyMode(null);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Özet oluşturulamadı.", "error");
      return;
    }
    notify(
      res.data.model === "lorn-fallback"
        ? "Model yanıtı alınamadı veya doğrulanamadı. Kaynak taraması kullanıldı."
        : res.data.model === "lorn-lesson"
          ? "Kaynaklı konu anlatımı"
          : res.data.model === "lorn-extract"
            ? "Kaynak metni üzerinden kontrol edildi."
            : "Model · " + res.data.model,
      "info",
    );
    setMessages((prev) => [...prev, res.data!.message]);
    if (res.data.cacheHit) {
      notify("Kayıtlı özet yüklendi.", "info");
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

    const ctl = new AbortController();
    ongoing.current = ctl;
    const res = await streamQuestion(
      {
        notebookId,
        question: q,
        summaryStyle,
        resetContext,
        topicId: resetContext ? undefined : topicId || undefined,
      },
      ctl.signal,
      setPreview,
    );
    ongoing.current = null;
    setPreview(null);
    setBusyMode(null);
    if (!res.ok || !res.data) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      setQuestion(q);
      notify(res.error ?? "Yanıt alınamadı.", ctl.signal.aborted ? "info" : "error");
      return;
    }
    const notices = {
      cache: "Kayıtlı yanıt gösteriliyor.",
      missing: "Seçili kaynaklarda yeterli kanıt bulunamadı.",
      lesson: "Kaynaklı konu anlatımı",
      extract: "Yanıt kaynak metninden çıkarıldı.",
      model: "Model yanıtı kaynakla karşılaştırıldı · " + res.data.model,
      unavailable: "Model yanıt vermedi. Kaynak metni gösteriliyor.",
      invalid: "Modelin yanıt biçimi okunamadı. Kaynak metni gösteriliyor.",
      unverified: "Model yanıtı eksik veya atıfları doğrulanamadı. Kaynak metni gösteriliyor.",
    };
    const trace = res.data.trace;
    const planning =
      trace?.planner === "model"
        ? "Planı model hazırladı. "
        : trace?.planner === "fallback"
          ? "Yerel plan kullanıldı. "
          : "";
    notify(planning + notices[res.data.route], "info");
    remember(res.data.subject ?? null);
    selectTopic("");
    void topicAction(notebookId).then((r) => updateTopics(r.topics));
    reset(false);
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
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      notify(res.error ?? "Not kaydı güncellenemedi.", "error");
      return;
    }
    setNotes((prev) =>
      nextSaved
        ? [{ ...msg, isSavedNote: true }, ...prev.filter((n) => n.id !== msg.id)]
        : prev.filter((n) => n.id !== msg.id),
    );
    notify(nextSaved ? "Yanıt notlara kaydedildi." : "Notlardan çıkarıldı.", "success");
  }

  return (
    <div className="mx-auto flex max-w-[1720px] flex-col gap-4 lg:min-h-[680px] lg:h-[calc(100dvh-7rem)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h1 className="break-words text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
          {description ? <p className="text-xs text-ink-muted">{description}</p> : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:max-xl:[&_button]:px-2 lg:max-xl:[&_button]:gap-1">
          {isAuthenticated && (
            <AnalysisView
              key={sources
                .filter((s) => s.isSelected)
                .map((s) => s.id)
                .join(":")}
              notebookId={notebookId}
              sources={sources}
            />
          )}
          {isAuthenticated ? (
            <Button
              type="button"
              variant={splitNotesOpen ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                setSplitNotesOpen((v) => !v);
                setMobilePane("studio");
              }}
            >
              <Columns2 className="h-4 w-4" />
              {splitNotesOpen ? "Studio Paneline Dön" : "Yan Yana Not Tut"}
            </Button>
          ) : null}
          {canEdit ? <ShareResourceButton resourceType="NOTEBOOK" resourceId={notebookId} /> : null}
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
            Özet türü
            <select
              value={summaryStyle}
              disabled={busyMode !== null}
              onChange={(e) => setSummaryStyle(e.target.value)}
              className="rounded-xl border border-line bg-card px-2 py-2 text-sm text-ink"
            >
              <option value="short">Kısa</option>
              <option value="detailed">Detaylı</option>
              <option value="linked">Bağlantılı ders</option>
              <option value="academic">Akademik</option>
              <option value="exam">Sınava hazırlık</option>
            </select>
          </label>
          <Button
            variant="primary"
            size="sm"
            disabled={busyMode !== null || selectedCount === 0}
            aria-label={tr.notebook.summarizeSelectedBtn}
            title={tr.notebook.summarizeSelectedBtn}
            onClick={handleGenerateSummary}
          >
            {busyMode === "SUMMARY" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Ders özeti çıkar
          </Button>
        </div>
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
            aria-pressed={mobilePane === key}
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

      <div
        className={cn(
          "grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-rows-[minmax(510px,1fr)] xl:gap-4",
          splitNotesOpen
            ? "lg:grid-cols-[minmax(200px,22fr)_minmax(0,43fr)_minmax(252px,35fr)]"
            : "lg:grid-cols-[minmax(204px,24fr)_minmax(0,50fr)_minmax(220px,26fr)]",
        )}
      >
        <div className={cn("min-h-0 min-w-0", mobilePane !== "sources" && "hidden lg:block")}>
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
            "flex min-h-0 min-w-0 flex-col rounded-2xl border border-line bg-studio p-3 sm:p-4 xl:p-5 [overflow-wrap:anywhere]",
            mobilePane !== "chat" && "hidden lg:flex",
          )}
        >
          <h2 className="mb-4 text-xl font-bold">Sohbet</h2>
          <div
            ref={conversation}
            tabIndex={0}
            aria-label="Sohbet geçmişi"
            className="min-h-48 max-h-[55dvh] flex-1 space-y-4 overflow-y-auto pr-1 lg:max-h-none"
          >
            {messages.length === 0 ? (
              <div className="py-16 text-center">
                <Sparkles className="mx-auto h-10 w-10 text-accent" />
                <h2 className="mt-3 text-lg font-bold text-ink">
                  Kaynak Temelli Ders Sentezine Hazır
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
                  Sol panelden PDF kaynaklarınızı seçin, üstteki özet butonuna tıklayın veya
                  aşağıdan kaynaklarınıza doğrudan soru sorun.
                </p>
              </div>
            ) : (
              messages.map((msg) =>
                msg.role === "USER" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[90%] rounded-2xl rounded-br-md bg-card-hover px-4 py-2.5 text-[15px] font-medium text-ink">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <article
                    key={msg.id}
                    className="space-y-3 rounded-2xl border border-line bg-studio-tile p-3 xl:p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <LornMark size={26} label="LORN" />
                      <Badge variant={msg.role === "SUMMARY" ? "accent" : "default"}>
                        {msg.role === "SUMMARY" ||
                        /^### (Ana fikir|Ders özeti|Çalışma sırası|Kısa özet|Akademik özet|Sınava hazırlık)/.test(
                          msg.content,
                        )
                          ? "Atıflı Ders Özeti"
                          : "Kaynak Yanıtı"}
                      </Badge>
                      {msg.isSavedNote ? (
                        <Badge variant="success">{tr.notebook.savedInNotesBadge}</Badge>
                      ) : null}
                    </div>

                    {msg.role === "SUMMARY" && selectedCount > 1 && (
                      <Coverage
                        sources={sources.filter((s) => s.isSelected)}
                        proofs={msg.citations}
                        compact
                      />
                    )}
                    {msg.processing && (
                      <details className="text-xs text-ink-muted">
                        <summary className="cursor-pointer font-medium hover:text-accent">
                          {msg.processing.strategy === "cache"
                            ? "Kayıtlı yanıt"
                            : msg.processing.accepted
                              ? "Model destekli"
                              : msg.processing.calls
                                ? "Kaynak denetimi sonrası yerel yanıt"
                                : "Yerel yanıt"}
                        </summary>
                        <p className="mt-1 leading-relaxed">
                          {msg.processing.strategy &&
                            {
                              cache: "Önceki yanıt bu kaynak sürümleriyle eşleşti.",
                              "local-tool": "Kaynaklardaki bilgiler yerel araçlarla işlendi.",
                              "local-extract": "İlgili ifade doğrudan kaynakta bulundu.",
                              "no-evidence": "İstenilen bilgi kaynakta doğrulanamadı.",
                              clarify: "Belirsiz ifadeler için ek değerlendirme istendi.",
                              interpret: "Modelden kaynaklara dayanarak açıklama istendi.",
                              synthesize:
                                "Modelden birden fazla belgeyi birlikte değerlendirmesi istendi.",
                              "deep-summary": "Ders özeti için ilgili bölümler modele gönderildi.",
                              template: "Seçtiğin biçim doğrudan kaynaklardan hazırlandı.",
                              offline: "Dil modeli kapalı. Kaynak metni kullanıldı.",
                            }[msg.processing.strategy]}{" "}
                          {msg.processing.expanded && "Anlamsal aramayla tekrar tarandı."} Dil
                          modeli çağrısı · {msg.processing.calls}
                          {msg.processing.timing && (
                            <span className="block">
                              Arama {msg.processing.timing.retrieval} ms · Yerel işlem{" "}
                              {msg.processing.timing.local} ms · Model {msg.processing.timing.model}{" "}
                              ms · Kontrol {msg.processing.timing.verify} ms · Toplam{" "}
                              {msg.processing.timing.total} ms
                            </span>
                          )}
                          {msg.processing.reason && (
                            <span className="block">{msg.processing.reason}</span>
                          )}
                        </p>
                      </details>
                    )}
                    <CitationRichText
                      content={msg.content}
                      citations={msg.citations.filter((c) =>
                        sources.some((s) => s.id === c.sourceId && s.isSelected),
                      )}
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
                      {isAuthenticated ? (
                        <SendNotebookEntryToNotesButton
                          notebookId={notebookId}
                          notebookTitle={title}
                          entryLabel={msg.role === "SUMMARY" ? "Ders Özeti" : "Kaynak Yanıtı"}
                          markdownContent={msg.content}
                          citations={msg.citations
                            .filter((c) => sources.some((s) => s.id === c.sourceId && s.isSelected))
                            .map((c) => ({
                              refNumber: c.index,
                              sourceTitle: c.sourceTitle,
                              pageNumber: c.pageNumber,
                            }))}
                        />
                      ) : null}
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

          {busyMode === "QA" && (
            <div className="flex items-center gap-3 mt-2 text-xs">
              <div className="min-w-0 flex-1" aria-live="polite">
                {preview && (
                  <>
                    <strong>
                      İlk kaynak adayı · {preview.title} · s. {preview.page}
                    </strong>
                    <p className="break-words line-clamp-2">{preview.excerpt}</p>
                  </>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => ongoing.current?.abort()}
                type="button"
              >
                Durdur
              </Button>
            </div>
          )}
          <p role="status" className="mt-2 text-xs text-ink-muted">
            {busyMode
              ? "Seçili kaynaklar inceleniyor…"
              : "Yanıtı kontrol etmek için numaralı alıntıyı açın. OCR ile okunan sayılarda hata olabilir."}
          </p>
          {isAuthenticated && (
            <div className="mt-2 flex justify-between gap-2 text-xs text-ink-muted">
              <span>
                {resetContext
                  ? "Sonraki soruda önceki konu kullanılmayacak."
                  : subject
                    ? "Önceki konu · " + subject
                    : "Takip sorularında seçili kaynaklara ait geçmiş kullanılır."}
              </span>
              <button
                type="button"
                className="shrink-0 font-semibold text-accent"
                disabled={!!busyMode}
                onClick={() => reset(!resetContext)}
              >
                {resetContext ? "Vazgeç" : "Yeni konu"}
              </button>
            </div>
          )}
          {isAuthenticated && topics.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <label className="min-w-0 flex-1 font-semibold text-ink-muted">
                <span className="sr-only">Sohbet hafızası</span>
                <select
                  className="w-full min-w-0 rounded-lg border border-line bg-card p-2 text-ink"
                  value={topicId}
                  disabled={resetContext || !!busyMode}
                  onChange={(e) => selectTopic(e.target.value)}
                >
                  <option value="">Sohbet hafızası · Otomatik</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.topic}
                    </option>
                  ))}
                </select>
              </label>
              {topicId && (
                <p className="break-words">
                  Önceki soru · {topics.find((t) => t.id === topicId)?.question}
                </p>
              )}
              {confirmClear ? (
                <div className="flex flex-wrap gap-3">
                  <span>Konular unutulacak, mesajlar kalacak.</span>
                  <button
                    className="text-rose-500"
                    onClick={async () => {
                      const r = await topicAction(notebookId, true);
                      if (r.ok) {
                        remember(null);
                        selectTopic("");
                        updateTopics([]);
                        reset(false);
                        notify("Konu hafızası temizlendi.", "success");
                      } else notify("Hafıza temizlenemedi.", "error");
                      confirm(false);
                    }}
                  >
                    Onayla
                  </button>
                  <button onClick={() => confirm(false)}>İptal</button>
                </div>
              ) : (
                <button
                  disabled={!!busyMode}
                  className="text-ink-muted underline"
                  onClick={() => confirm(true)}
                >
                  Konuları unut
                </button>
              )}
            </div>
          )}
          <form onSubmit={handleAskQuestion} className="mt-3">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-studio-tile py-1.5 pl-3 pr-1.5 focus-within:border-accent">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={tr.notebook.askPlaceholder}
                aria-label={tr.notebook.askPlaceholder}
                className="h-9 min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <span className="hidden shrink-0 text-xs font-semibold tabular-nums text-ink-muted xl:inline">
                {selectedCount} {tr.notebook.activeSourcesSuffix}
              </span>
              <button
                type="submit"
                disabled={busyMode !== null || question.trim().length < 3 || selectedCount === 0}
                aria-label="Soruyu gönder"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-ink-on transition-colors enabled:hover:bg-accent-hover disabled:cursor-not-allowed"
              >
                {busyMode === "QA" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Sağ Sütun: 8 Araçlı Studio Paneli veya Bölünmüş Not Çekmecesi (Split-View) */}
        <div
          className={cn(
            "min-h-0 min-w-0",
            splitNotesOpen && "overflow-y-auto",
            mobilePane !== "studio" && "hidden lg:block",
          )}
        >
          {splitNotesOpen && isAuthenticated ? (
            <LazyNotebookSplitNotesDrawer
              notebookId={notebookId}
              notebookTitle={title}
              onClose={() => setSplitNotesOpen(false)}
            />
          ) : null}
          <div className={cn("h-full", splitNotesOpen && isAuthenticated && "hidden")}>
            <StudioPanel
              notebookId={notebookId}
              isAuthenticated={isAuthenticated}
              sources={sources.filter((s) => s.isSelected)}
              selectedSourceCount={selectedCount}
              initialArtifacts={initialArtifacts}
              savedNotes={savedNotes}
            />
          </div>
        </div>
      </div>

      {/* Tıklanabilir [1] Kaynak Atıf Önizleme Modalı */}
      <Dialog
        open={Boolean(activeCitation)}
        onOpenChange={(open) => !open && setActiveCitation(null)}
        title={tr.notebook.citationPreviewTitle}
        description="Alıntıyı incele veya belgenin ilgili sayfasına git."
      >
        {activeCitation && !isAuthenticated && <Evidence proof={activeCitation} />}
        {activeCitation?.version && isAuthenticated && (
          <Tutor key={activeCitation.chunkId} proof={activeCitation} />
        )}
      </Dialog>
    </div>
  );
}
