"use client";

import * as React from "react";
import { FileText, FileUp, Globe, Loader2, Plus, Search, Trash2, Video } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { NotebookSourceMeta } from "@/features/notebook-studio/service";
import {
  addPastedSourceAction,
  addWebOrYouTubeSourceAction,
} from "@/features/notebook-studio/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface SourcesPanelProps {
  notebookId: string;
  canEdit: boolean;
  sources: NotebookSourceMeta[];
  onToggleSource: (sourceId: string, nextSelected: boolean) => void;
  onToggleAll: (nextSelected: boolean) => void;
  onDeleteSource: (sourceId: string) => void;
  onSourceAdded: () => void;
}

export function SourcesPanel({
  notebookId,
  canEdit,
  sources,
  onToggleSource,
  onToggleAll,
  onDeleteSource,
  onSourceAdded,
}: SourcesPanelProps) {
  const { notify } = useToast();
  const [filter, setFilter] = React.useState("");
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [webOpen, setWebOpen] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [webUrl, setWebUrl] = React.useState("");
  const [webTitle, setWebTitle] = React.useState("");
  const [webTranscript, setWebTranscript] = React.useState("");

  const [limit, show] = React.useState(20);
  const filtered = React.useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? sources.filter((s) => s.title.toLowerCase().includes(q)) : sources;
  }, [sources, filter]);

  const allSelected = sources.length > 0 && sources.every((s) => s.isSelected);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/notebooks/${notebookId}/sources`, {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        source?: { ocrPages?: number[] };
      };
      if (!res.ok || !payload.ok) {
        notify(payload.error ?? "Dosya yüklenemedi.", "error");
      } else {
        notify(
          payload.source?.ocrPages?.length
            ? `OCR ile okunan sayfalar ${payload.source.ocrPages.join(", ")}. Sayıları asıl PDF ile kontrol edin.`
            : `"${file.name}" ayrıştırıldı ve kaynaklara eklendi.`,
          "success",
        );
        setUploadOpen(false);
        onSourceAdded();
      }
    } catch {
      notify("Dosya yükleme sırasında bağlantı hatası oluştu.", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSavePastedNote(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    const res = await addPastedSourceAction({
      notebookId,
      title: noteTitle,
      content: noteBody,
      sourceType: "TEXT",
    });
    setUploading(false);
    if (!res.ok) {
      notify(res.error ?? "Not kaynağı eklenemedi.", "error");
      return;
    }
    setNoteTitle("");
    setNoteBody("");
    setNoteOpen(false);
    notify("Metin kaynağı eklendi.", "success");
    onSourceAdded();
  }

  async function handleSaveWebOrYouTube(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    const res = await addWebOrYouTubeSourceAction({
      notebookId,
      url: webUrl,
      customTitle: webTitle,
      manualTranscript: webTranscript,
    });
    setUploading(false);
    if (!res.ok) {
      notify(res.error ?? "Web veya YouTube kaynağı eklenemedi.", "error");
      return;
    }
    setWebUrl("");
    setWebTitle("");
    setWebTranscript("");
    setWebOpen(false);
    notify(`"${res.data?.title ?? "Kaynak"}" kaynak havuzuna eklendi.`, "success");
    onSourceAdded();
  }

  return (
    <section
      aria-label="Kaynaklar paneli"
      className="flex h-full flex-col rounded-2xl border border-line bg-studio p-3 xl:p-4"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold text-ink">{tr.notebook.sourcesHeading}</h2>
        <span className="text-xs tabular-nums text-ink-muted">
          {sources.filter((s) => s.isSelected).length} / {sources.length} seçili
        </span>
      </div>

      {canEdit ? (
        <div className="mb-3 space-y-2">
          <Button
            variant="secondary"
            className="w-full"
            aria-label={tr.notebook.addSourceBtn}
            onClick={() => setUploadOpen(true)}
          >
            <Plus className="h-5 w-5" /> Kaynak ekle
          </Button>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1 px-1"
              aria-label={tr.notebook.addNoteBtn}
              onClick={() => setNoteOpen(true)}
            >
              <FileText className="hidden h-4 w-4 xl:block" /> Not oluştur
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="gap-1 px-1"
              title="YouTube Videosu / Web Makalesi"
              aria-label="+ YouTube Videosu / Web Makalesi"
              onClick={() => setWebOpen(true)}
            >
              <Globe className="hidden h-4 w-4 xl:block" /> Web / Video
            </Button>
          </div>
        </div>
      ) : null}

      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            show(20);
          }}
          placeholder={tr.notebook.searchSourcesPlaceholder}
          aria-label={tr.notebook.searchSourcesPlaceholder}
          className="h-9 w-full rounded-xl border border-line bg-studio-tile pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent"
        />
      </label>

      {sources.length > 0 ? (
        <label className="mb-2 flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-muted hover:bg-studio-tile">
          <span>{tr.notebook.selectAllSources}</span>
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={allSelected}
            onChange={(e) => onToggleAll(e.target.checked)}
            className="h-4 w-4 rounded accent-accent"
          />
        </label>
      ) : null}

      <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-muted">{tr.notebook.emptySourcesHint}</p>
        ) : (
          filtered.slice(0, limit).map((src) => (
            <div key={src.id} className="flex items-center justify-between gap-1 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                {src.sourceType === "YOUTUBE" ? (
                  <Video className="h-4 w-4 shrink-0 text-status-repeat" />
                ) : src.sourceType === "URL" ? (
                  <Globe className="h-4 w-4 shrink-0 text-status-easy" />
                ) : (
                  <FileText
                    className={`h-4 w-4 shrink-0 ${
                      src.sourceType === "PDF" ? "text-status-repeat" : "text-accent"
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
                    {src.title}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-ink-muted">
                    {src.sourceType === "TEXT" ? "Metin" : src.sourceType} · {src.pageCount} sayfa
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {canEdit ? (
                  <button
                    type="button"
                    aria-label={`${src.title} kaynağını sil`}
                    onClick={() => onDeleteSource(src.id)}
                    className="rounded p-1 text-ink-muted hover:text-status-repeat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={src.isSelected}
                  aria-label={`${src.title} kaynağını aktif bağlama dahil et`}
                  onChange={(e) => onToggleSource(src.id, e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded accent-accent"
                />
              </div>
            </div>
          ))
        )}
        {filtered.length > limit && (
          <Button size="sm" variant="secondary" onClick={() => show(limit + 20)}>
            Daha fazla kaynak · {filtered.length - limit}
          </Button>
        )}
      </div>

      <Dialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        title="PDF veya Ders Belgesi Yükle"
        description="PDF, TXT veya Markdown · 20 MB. Metinsiz PDF sayfaları Türkçe ve İngilizce OCR ile yerel olarak okunur (en fazla 20 tarama sayfası)."
      >
        <div className="space-y-4">
          <label className="flex min-h-[130px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-card p-6 text-center hover:border-accent">
            {uploading ? (
              <Loader2 className="h-7 w-7 animate-spin text-accent" />
            ) : (
              <FileUp className="h-7 w-7 text-accent" />
            )}
            <span className="mt-2 text-sm font-semibold text-ink">
              {uploading
                ? "Belge ayrıştırılıyor..."
                : "Dosya Seçmek İçin Tıklayın (.pdf, .txt, .md)"}
            </span>
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              disabled={uploading}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>
      </Dialog>

      <Dialog
        open={noteOpen}
        onOpenChange={setNoteOpen}
        title="Metin veya Ders Notu Kaynağı Ekle"
        description="Ders notunuzu veya makale metnini doğrudan kaynak havuzuna ekleyin."
      >
        <form onSubmit={handleSavePastedNote} className="space-y-3">
          <Input
            required
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="Kaynak Başlığı (Örn. 07. Kümeleme Ders Notu)"
          />
          <textarea
            required
            rows={6}
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder="Ders içeriğini buraya yapıştırın (en az 20 karakter)..."
            className="w-full rounded-xl border border-line bg-card p-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNoteOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={uploading || noteBody.trim().length < 20}
            >
              Kaynağı Ekle
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={webOpen}
        onOpenChange={setWebOpen}
        title="YouTube Ders Videosu veya Web Makalesi Ekle"
        description="YouTube video bağlantısından altyazıyı/transkripti veya açık bir ders web sayfasının metnini otomatik çıkarıp kaynaklarınıza ekler."
      >
        <form onSubmit={handleSaveWebOrYouTube} className="space-y-3">
          <Input
            required
            type="url"
            value={webUrl}
            onChange={(e) => setWebUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... veya https://..."
            aria-label="YouTube veya Web URL"
          />
          <Input
            value={webTitle}
            onChange={(e) => setWebTitle(e.target.value)}
            placeholder="Özel başlık (isteğe bağlı, boş bırakılırsa otomatik çekilir)"
            aria-label="Özel kaynak başlığı"
          />
          <textarea
            rows={4}
            value={webTranscript}
            onChange={(e) => setWebTranscript(e.target.value)}
            placeholder="İsteğe bağlı: Altyazısı kapalı videolar veya çevrimdışı mod için transkript / ders notu yapıştırabilirsiniz..."
            aria-label="Yedek transkript metni"
            className="w-full rounded-xl border border-line bg-card p-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setWebOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={uploading || !webUrl.trim()}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {uploading ? "İçerik Çekiliyor..." : "Kaynağı Çek ve Ekle"}
            </Button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
