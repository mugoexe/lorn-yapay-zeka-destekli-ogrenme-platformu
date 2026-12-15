"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import type {
  StudioReportOutput,
  StudioSlideDeckOutput,
} from "@/server/ai/schemas/studio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SlideDeckViewer({ data }: { data: StudioSlideDeckOutput }) {
  const [idx, setIdx] = React.useState(0);
  const slide = data.slides[idx] ?? data.slides[0]!;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setIdx((i) => Math.min(data.slides.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data.slides.length]);

  return (
    <div className="space-y-4">
      <div className="flex min-h-[300px] flex-col justify-between rounded-2xl border border-line bg-canvas p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <Badge variant="accent">Slayt {slide.slideNumber}</Badge>
          <span className="text-xs text-ink-muted">{slide.sourceRef}</span>
        </div>

        <div className="my-6 space-y-4">
          <h3 className="text-xl font-extrabold text-ink sm:text-2xl">{slide.heading}</h3>
          <ul className="space-y-2.5 text-sm text-ink">
            {slide.bullets.map((b, bIdx) => (
              <li key={bIdx} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="border-t border-line pt-3 text-xs text-ink-muted">
          Konuşmacı Notu: {slide.speakerNote}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          disabled={idx === 0}
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
        >
          <ArrowLeft className="h-4 w-4" />
          Önceki Slayt
        </Button>
        <span className="text-xs font-bold tabular-nums text-ink-muted">
          {idx + 1} / {data.slides.length} (← / → klavye destekli)
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={idx >= data.slides.length - 1}
          onClick={() => setIdx((i) => Math.min(data.slides.length - 1, i + 1))}
        >
          Sonraki Slayt
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function StudyReportViewer({ data }: { data: StudioReportOutput }) {
  function handleDownloadMarkdown() {
    const lines: string[] = [
      `# ${data.reportTitle}`,
      "",
      data.executiveOverview,
      "",
      ...data.sections.flatMap((sec) => [
        `## ${sec.heading}`,
        sec.summary,
        "",
        ...sec.keyPoints.map((kp) => `- ${kp}`),
        `*(Kaynak: ${sec.sourceRef})*`,
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.reportTitle.slice(0, 50).replace(/\s+/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">{data.executiveOverview}</p>
        <Button variant="secondary" size="sm" onClick={handleDownloadMarkdown}>
          <Download className="h-4 w-4 text-accent" />
          .md İndir
        </Button>
      </div>

      <div className="max-h-[55vh] space-y-3.5 overflow-y-auto pr-1">
        {data.sections.map((sec, idx) => (
          <div key={idx} className="rounded-2xl border border-line bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-ink">{sec.heading}</h4>
              <span className="text-[10px] text-accent">{sec.sourceRef}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink/90">{sec.summary}</p>
            <ul className="mt-2 space-y-1 text-xs text-ink-muted">
              {sec.keyPoints.map((kp, kIdx) => (
                <li key={kIdx}>• {kp}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SlideDeckViewer;

