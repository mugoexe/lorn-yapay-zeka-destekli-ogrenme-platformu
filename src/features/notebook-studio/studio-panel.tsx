"use client";

import * as React from "react";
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
import { generateStudioArtifactAction } from "@/features/notebook-studio/actions";
import { StudioArtifactModal } from "@/features/notebook-studio/studio-artifact-modal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

interface StudioPanelProps {
  notebookId: string;
  isAuthenticated: boolean;
  selectedSourceCount: number;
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
  { type: "SLIDE_DECK", label: "Slayt Sunusu", icon: Presentation, accentClass: "text-status-repeat" },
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
  initialArtifacts,
  savedNotes,
}: StudioPanelProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [artifacts, setArtifacts] = React.useState<StudioArtifactItem[]>(initialArtifacts);
  const [pendingType, setPendingType] = React.useState<StudioArtifactType | null>(null);
  const [openArtifact, setOpenArtifact] = React.useState<StudioArtifactItem | null>(null);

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
    const res = await generateStudioArtifactAction({ notebookId, artifactType: type });
    setPendingType(null);

    if (!res.ok || !res.data) {
      notify(res.error ?? "Studio üretimi başarısız oldu.", "error");
      return;
    }

    const { artifact, reusedFromHistory } = res.data;
    setArtifacts((prev) => {
      const filtered = prev.filter((a) => a.id !== artifact.id);
      return [artifact, ...filtered];
    });

    if (artifact.targetUrl) {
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
    if (item.targetUrl) {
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
                          {art.targetUrl ? " • Çalışmaya Aç →" : " • Görüntüle"}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {savedNotes.length > 0 ? (
            <div className="space-y-1.5 border-t border-line pt-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Sabitlenen Notlar ({savedNotes.length})
              </h4>
              {savedNotes.map((note) => (
                <div
                  key={`note-${note.id}`}
                  className="rounded-xl border border-line bg-studio-tile p-2.5 text-[11px] text-ink"
                >
                  <p className="line-clamp-3 whitespace-pre-line">{note.content}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </aside>

      <StudioArtifactModal artifact={openArtifact} onClose={() => setOpenArtifact(null)} />
    </>
  );
}

