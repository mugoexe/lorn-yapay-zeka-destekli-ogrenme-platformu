"use client";

import { AssessmentView } from "./assessment-view";
import { Coverage, type Selection } from "./coverage";
import { Draft } from "./draft";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { StudioArtifactItem } from "@/features/notebook-studio/studio-service";
import type {
  StudioAudioOverviewOutput,
  StudioFlashcardDeckOutput,
  StudioInfographicOutput,
  StudioMindMapOutput,
  StudioReportOutput,
  StudioSlideDeckOutput,
  StudioVideoOverviewOutput,
} from "@/server/ai/schemas/studio";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

const LazyMindMap = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/mindmap-infographic-viewer").then(
      (m) => m.MindMapViewer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-2xl" /> },
);

const LazyInfographic = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/mindmap-infographic-viewer").then(
      (m) => m.InfographicViewer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-2xl" /> },
);

const LazyAudioPlayer = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/audio-video-viewer").then(
      (m) => m.AudioOverviewPlayer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-2xl" /> },
);

const LazyVideoPlayer = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/audio-video-viewer").then(
      (m) => m.VideoOverviewPlayer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-2xl" /> },
);

const LazySlideDeck = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/slides-report-viewer").then(
      (m) => m.SlideDeckViewer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-2xl" /> },
);

const LazyStudyReport = dynamic(
  () =>
    import("@/features/notebook-studio/viewers/slides-report-viewer").then(
      (m) => m.StudyReportViewer,
    ),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-2xl" /> },
);

interface StudioArtifactModalProps {
  onSave: (id: string, state: import("@/server/ai/schemas/studio").Attempt) => void;
  sources: Selection;
  artifact: StudioArtifactItem | null;
  onClose: () => void;
}

export function StudioArtifactModal({
  artifact,
  onClose,
  sources,
  onSave,
}: StudioArtifactModalProps) {
  if (!artifact) return null;

  const exam = "cards" in artifact.payload ? artifact.payload.assessment : undefined;
  return (
    <Dialog
      open={Boolean(artifact)}
      onOpenChange={(open) => !open && onClose()}
      title={artifact.title}
      className="max-w-3xl"
    >
      <Coverage
        proofs={artifact.proofs ?? []}
        sources={sources}
        compact={"cards" in artifact.payload}
        exam={!!exam}
      />
      {exam ? (
        <>
          <AssessmentView
            onSave={onSave}
            key={artifact.id}
            id={artifact.id}
            exam={exam}
            proofs={artifact.proofs ?? []}
          />
          {artifact.linkedSetId && (
            <Link href={"/sets/" + artifact.linkedSetId + "/test"} className="text-sm text-accent">
              Kalıcı set sınavını aç →
            </Link>
          )}
        </>
      ) : artifact.artifactType === "MIND_MAP" ? (
        <LazyMindMap data={artifact.payload as StudioMindMapOutput} />
      ) : artifact.artifactType === "INFOGRAPHIC" ? (
        <LazyInfographic data={artifact.payload as StudioInfographicOutput} />
      ) : artifact.artifactType === "AUDIO_OVERVIEW" ? (
        <LazyAudioPlayer
          key={artifact.id}
          id={artifact.id}
          data={artifact.payload as StudioAudioOverviewOutput}
        />
      ) : artifact.artifactType === "VIDEO_OVERVIEW" ? (
        <LazyVideoPlayer data={artifact.payload as StudioVideoOverviewOutput} />
      ) : artifact.artifactType === "SLIDE_DECK" ? (
        <LazySlideDeck data={artifact.payload as StudioSlideDeckOutput} />
      ) : artifact.artifactType === "REPORT" ? (
        <LazyStudyReport data={artifact.payload as StudioReportOutput} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-muted">
            {(artifact.payload as StudioFlashcardDeckOutput).deckDescription}
          </p>
          {!artifact.linkedSetId && <Draft key={artifact.id} item={artifact} />}
          {artifact.linkedSetId ? (
            <div className="flex flex-wrap gap-3">
              <Link href={`/sets/${artifact.linkedSetId}/study`}>
                <Button variant="primary">3B Bilgi Kartları (SM-2) Başlat</Button>
              </Link>
              <Link href={`/sets/${artifact.linkedSetId}/learn`}>
                <Button variant="secondary">Adaptif Öğren (Learn)</Button>
              </Link>
              <Link href={`/sets/${artifact.linkedSetId}/test`}>
                <Button variant="secondary">4 Soru Tipli Sınav & Yazdır</Button>
              </Link>
            </div>
          ) : null}
        </div>
      )}
      {exam && !artifact.linkedSetId && (
        <details className="mt-5 border-t border-line py-3">
          <summary className="cursor-pointer font-semibold text-accent">
            Çalışma setine aktar ve gecikmeli tekrar ekle
          </summary>
          <Draft key={artifact.id} item={artifact} />
        </details>
      )}
    </Dialog>
  );
}
