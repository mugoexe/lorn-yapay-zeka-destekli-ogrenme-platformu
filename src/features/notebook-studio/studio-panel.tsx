"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  FileCheck2,
  FileSpreadsheet,
  Headphones,
  Layers,
  Loader2,
  Network,
  Presentation,
  Sparkles,
  Video,
} from "lucide-react";
import type { StudioArtifactType } from "@/server/ai/schemas/studio";
import type { NotebookMessageItem } from "@/features/notebook-studio/service";
import type { StudioArtifactItem } from "@/features/notebook-studio/studio-service";
import { Evidence } from "./evidence";
import {
  olderArtifactsAction,
  generateStudioArtifactAction,
} from "@/features/notebook-studio/actions";
import { StudioArtifactModal } from "@/features/notebook-studio/studio-artifact-modal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

interface StudioPanelProps {
  notebookId: string;
  isAuthenticated: boolean;
  selectedSourceCount: number;
  sources: { id: string; title: string }[];
  initialArtifacts: StudioArtifactItem[];
  savedNotes: NotebookMessageItem[];
}

const STUDIO_TILES: ReadonlyArray<{
  type: StudioArtifactType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}> = [
  { type: "AUDIO_OVERVIEW", label: "Sesli Özet", icon: Headphones, accentClass: "text-accent" },
  {
    type: "SLIDE_DECK",
    label: "Slayt Sunusu",
    icon: Presentation,
    accentClass: "text-status-repeat",
  },
  { type: "VIDEO_OVERVIEW", label: "Videolu Özet", icon: Video, accentClass: "text-status-easy" },
  { type: "MIND_MAP", label: "Zihin Haritası", icon: Network, accentClass: "text-accent" },
  { type: "REPORT", label: "Raporlar", icon: FileSpreadsheet, accentClass: "text-status-warn" },
  { type: "FLASHCARDS", label: "Bilgi Kartları", icon: Layers, accentClass: "text-status-warn" },
  { type: "TEST", label: "Test", icon: FileCheck2, accentClass: "text-status-easy" },
  { type: "INFOGRAPHIC", label: "İnfografik", icon: BarChart3, accentClass: "text-accent" },
];

export function StudioPanel({
  notebookId,
  isAuthenticated,
  selectedSourceCount,
  sources,
  initialArtifacts,
  savedNotes,
}: StudioPanelProps) {
  const [more, setMore] = React.useState(initialArtifacts.length === 25);
  const [loading, load] = React.useState(false);
  const [cursor, next] = React.useState(initialArtifacts.at(-1)?.id);
  const [query, search] = React.useState("");
  const [difficulty, setDifficulty] = React.useState("medium");
  const [count, setCount] = React.useState(10);
  const router = useRouter();
  const { notify } = useToast();
  const [artifacts, setArtifacts] = React.useState<StudioArtifactItem[]>(initialArtifacts);
  const [pendingType, setPendingType] = React.useState<StudioArtifactType | null>(null);
  const [openArtifact, setOpenArtifact] = React.useState<StudioArtifactItem | null>(null);

  const onSave = React.useCallback(
    (id: string, progress: import("@/server/ai/schemas/studio").Attempt) => {
      setArtifacts((previous) =>
        previous.map((a) =>
          a.id === id && "cards" in a.payload ? { ...a, payload: { ...a.payload, progress } } : a,
        ),
      );
    },
    [],
  );
  async function older() {
    if (!cursor || loading) return;
    load(true);
    try {
      const page = await olderArtifactsAction(notebookId, cursor);
      setArtifacts((prev) => [...prev, ...page.filter((a) => !prev.some((b) => b.id === a.id))]);
      next(page.at(-1)?.id);
      setMore(page.length === 25);
    } catch {
      notify("Geçmiş alınamadı.", "error");
    } finally {
      load(false);
    }
  }
  async function handleGenerate(type: StudioArtifactType) {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    if (selectedSourceCount === 0) {
      notify("Üretim için sol panelden en az 1 aktif kaynak seçin.", "error");
      return;
    }

    setPendingType(type);
    const res = await generateStudioArtifactAction({
      notebookId,
      artifactType: type,
      ...(type === "TEST" ? { difficulty, count } : {}),
    });
    setPendingType(null);

    if (!res.ok || !res.data) {
      notify(res.error ?? "Studio üretimi başarısız oldu.", "error");
      return;
    }

    const { artifact, reusedFromHistory } = res.data;
    if (res.data.production) notify(res.data.production, "info");
    setArtifacts((prev) => {
      const filtered = prev.filter((a) => a.id !== artifact.id);
      return [artifact, ...filtered];
    });

    if (artifact.targetUrl && type !== "TEST") {
      notify(
        reusedFromHistory
          ? "Hazır çalışma setine yönlendiriliyorsunuz..."
          : "Seçili PDF kaynaklarından çalışma seti üretildi!",
        "success",
      );
      router.push(artifact.targetUrl);
      return;
    }

    setOpenArtifact(artifact);
  }

  function handleOpenHistoryItem(item: StudioArtifactItem) {
    if (item.targetUrl && item.artifactType !== "TEST") {
      router.push(item.targetUrl);
      return;
    }
    setOpenArtifact(item);
  }

  return (
    <>
      <aside
        aria-label="Studio dönüşüm paneli"
        className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-studio p-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-ink">Studio</h2>
          <Badge variant="accent">8 Araç</Badge>
        </div>

        {/* Aralıklı Tekrar Bilgi Kartı Tanıtım Bandı (Referans Görsel 5 Sağ Üst) */}
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-accent/35 bg-surface-elevated p-3">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-status-warn" />
            <p className="text-[11px] leading-snug text-ink">
              Bilgi kartları artık <strong>SM-2 aralıklı tekrar</strong> ile çalışma sürenizi
              optimize ediyor.
            </p>
          </div>
          <button
            type="button"
            disabled={pendingType !== null}
            onClick={() => void handleGenerate("FLASHCARDS")}
            className="shrink-0 rounded-full bg-card px-3 py-1 text-xs font-bold text-ink hover:bg-card-hover"
          >
            Dene
          </button>
        </div>

        <div className="rounded-xl border border-line bg-card p-3 text-xs">
          <h3 className="mb-2 font-bold">Test ayarları</h3>
          <div className="flex flex-wrap gap-2">
            <label className="flex-1">
              Zorluk
              <select
                className="mt-1 block w-full rounded-lg border border-line bg-surface p-2"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="easy">Kolay</option>
                <option value="medium">Orta</option>
                <option value="hard">Zor</option>
              </select>
            </label>
            <label className="flex-1">
              Soru hedefi
              <select
                className="mt-1 block w-full rounded-lg border border-line bg-surface p-2"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[5, 10, 15, 20, 30, 40].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-ink-muted">
            Test düğmesiyle başla. Soru sayısı doğrulanabilen içerikle sınırlı.
          </p>
        </div>
        {/* 2 Sütunlu 8 Studio Üretim Kutucuğu */}
        <div className="grid grid-cols-2 gap-2">
          {STUDIO_TILES.map((tile) => {
            const Icon = tile.icon;
            const isRunning = pendingType === tile.type;
            return (
              <button
                key={tile.type}
                type="button"
                disabled={pendingType !== null}
                onClick={() => void handleGenerate(tile.type)}
                className="flex min-h-[54px] items-center gap-2.5 rounded-xl border border-line bg-studio-tile px-3 py-2.5 text-left text-xs font-bold text-ink transition-colors hover:border-accent hover:bg-card disabled:opacity-50"
              >
                {isRunning ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" />
                ) : (
                  <Icon className={`h-4 w-4 shrink-0 ${tile.accentClass}`} />
                )}
                <span className="truncate">{tile.label}</span>
              </button>
            );
          })}
        </div>

        {/* Üretilen Studio Materyalleri Geçmişi */}
        <div className="flex-1 space-y-2 overflow-y-auto border-t border-line pt-3">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            Üretilen Materyaller ({artifacts.length})
          </h3>
          {artifacts.length === 0 ? (
            <p className="text-xs text-ink-muted">
              Yukarıdaki araçlardan birine tıklayarak seçili PDF&apos;lerden anında içerik üretin.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {artifacts.map((art) => {
                const meta = STUDIO_TILES.find((t) => t.type === art.artifactType);
                const Icon = meta?.icon ?? Sparkles;
                return (
                  <li key={art.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenHistoryItem(art)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-line/60 bg-studio-tile px-3 py-2 text-left transition-colors hover:border-accent hover:bg-card"
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${meta?.accentClass ?? "text-accent"}`} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink">{art.title}</p>
                        <p className="text-[10px] text-ink-muted">
                          {meta?.label ?? art.artifactType}
                          {" · " + new Date(art.createdAt).toLocaleDateString("tr-TR")}
                          {art.proofs?.some((p) => !sources.some((s) => s.id === p.sourceId))
                            ? " · Eski seçim"
                            : art.artifactType === "TEST"
                              ? " · Testi aç" +
                                ("cards" in art.payload && art.payload.progress
                                  ? " · " +
                                    Object.keys(art.payload.progress.answers).length +
                                    "/" +
                                    art.payload.progress.order.length
                                  : "")
                              : art.targetUrl
                                ? " • Çalışmaya Aç →"
                                : " • Görüntüle"}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {more && (
            <button
              disabled={loading}
              className="text-xs font-semibold text-accent"
              onClick={older}
            >
              {loading ? "Yükleniyor…" : "Önceki materyalleri göster"}
            </button>
          )}
          {savedNotes.length > 0 ? (
            <div className="space-y-1.5 border-t border-line pt-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Sabitlenen Notlar ({savedNotes.length})
              </h4>
              <input
                aria-label="Sabitlenen notlarda ara"
                placeholder="Notlarda ara"
                className="w-full rounded-lg bg-studio-tile p-2 text-xs"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {savedNotes
                .filter((n) =>
                  n.content.toLocaleLowerCase("tr").includes(query.trim().toLocaleLowerCase("tr")),
                )
                .map((note) => (
                  <details
                    key={`note-${note.id}`}
                    className="rounded-xl border border-line bg-studio-tile p-2.5 text-[11px] text-ink"
                  >
                    <summary className="cursor-pointer break-words font-semibold">
                      {note.role === "NOTE" ? "Kişisel not · " : ""}
                      {note.content.slice(0, 85)}
                      {note.content.length > 85 ? "…" : ""}
                    </summary>
                    <p className="my-2 whitespace-pre-line break-words text-sm">{note.content}</p>
                    {note.citations.map((c) =>
                      sources.some((s) => s.id === c.sourceId) ? (
                        <Evidence key={c.index} proof={c} />
                      ) : null,
                    )}
                    {!note.citations.some((c) => sources.some((s) => s.id === c.sourceId)) && (
                      <p>Etkin kaynak bağlantısı yok.</p>
                    )}
                  </details>
                ))}
            </div>
          ) : null}
        </div>
      </aside>

      {openArtifact &&
        createPortal(
          <StudioArtifactModal
            onSave={onSave}
            sources={sources}
            artifact={openArtifact}
            onClose={() => setOpenArtifact(null)}
          />,
          document.body,
        )}
    </>
  );
}
