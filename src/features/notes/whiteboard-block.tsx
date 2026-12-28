"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Pencil,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { WhiteboardStroke } from "./schemas";

type DrawTool = WhiteboardStroke["tool"] | "eraser";
type StrokeColor = WhiteboardStroke["color"];

const COLOR_MAP: Record<StrokeColor, string> = {
  accent: "#4255FF",
  ink: "#F6F7FB",
  emerald: "#10B981",
  amber: "#F59E0B",
  rose: "#F43F5E",
  sky: "#38BDF8",
};

function pointsToSvgPath(pts: Array<[number, number]>): string {
  if (pts.length === 0) return "";
  const first = pts[0]!;
  let d = `M ${first[0]} ${first[1]}`;
  for (let i = 1; i < pts.length; i += 1) {
    d += ` L ${pts[i]![0]} ${pts[i]![1]}`;
  }
  return d;
}

export function WhiteboardBlock({
  strokes,
  title,
  onChange,
}: {
  strokes: WhiteboardStroke[];
  title: string;
  onChange: (nextStrokes: WhiteboardStroke[], nextTitle?: string) => void;
}) {
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const [tool, setTool] = React.useState<DrawTool>("pen");
  const [color, setColor] = React.useState<StrokeColor>("accent");
  const [activeStroke, setActiveStroke] = React.useState<WhiteboardStroke | null>(
    null,
  );
  const [textDraft, setTextDraft] = React.useState("");

  function getRelativePoint(e: React.PointerEvent<SVGSVGElement>): [number, number] {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
    const scaleX = 800 / Math.max(1, rect.width);
    const scaleY = 340 / Math.max(1, rect.height);
    return [
      Math.round((e.clientX - rect.left) * scaleX),
      Math.round((e.clientY - rect.top) * scaleY),
    ];
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (tool === "eraser") return;
    const pt = getRelativePoint(e);

    if (tool === "text") {
      const label = textDraft.trim() || "Etiket";
      if (strokes.length >= 400) return;
      const newTextStroke: WhiteboardStroke = {
        id: `s_${Date.now().toString(36)}`,
        tool: "text",
        color,
        width: 2,
        points: [pt],
        text: label.slice(0, 160),
      };
      onChange([...strokes, newTextStroke]);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveStroke({
      id: `s_${Date.now().toString(36)}`,
      tool,
      color,
      width: 2.5,
      points: [pt, pt],
    });
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!activeStroke) return;
    const pt = getRelativePoint(e);
    if (activeStroke.tool === "pen") {
      if (activeStroke.points.length >= 580) return;
      setActiveStroke({
        ...activeStroke,
        points: [...activeStroke.points, pt],
      });
    } else {
      setActiveStroke({
        ...activeStroke,
        points: [activeStroke.points[0]!, pt],
      });
    }
  }

  function handlePointerUp() {
    if (!activeStroke) return;
    if (strokes.length < 400) {
      onChange([...strokes, activeStroke]);
    }
    setActiveStroke(null);
  }

  function handleDownloadSvg() {
    const svg = svgRef.current;
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "lorn-cizim").slice(0, 40)}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
  const markerId = React.useId().replace(/:/g, "");

  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      {/* Araç Çubuğu */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: "pen", label: "Kalem", Icon: Pencil },
              { id: "arrow", label: "Ok", Icon: ArrowUpRight },
              { id: "rect", label: "Kutu", Icon: Square },
              { id: "ellipse", label: "Daire", Icon: Circle },
              { id: "text", label: "Metin", Icon: Type },
              { id: "eraser", label: "Silgi", Icon: Eraser },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              onClick={() => setTool(id)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors",
                tool === id
                  ? "bg-accent text-ink-on"
                  : "bg-card text-ink-muted hover:text-ink",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}

          {tool === "text" ? (
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder="Eklenecek metin (tuvale tıkla)..."
              className="ml-1 rounded-lg border border-line bg-canvas px-2 py-1 text-xs text-ink focus:border-accent focus:outline-none"
            />
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {(Object.keys(COLOR_MAP) as StrokeColor[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`${c} kalem rengi`}
              onClick={() => setColor(c)}
              className={cn(
                "h-5 w-5 rounded-full border transition-transform",
                color === c ? "scale-110 border-white" : "border-white/25",
              )}
              style={{ backgroundColor: COLOR_MAP[c] }}
            />
          ))}

          <span className="mx-1 h-4 w-px bg-line" />

          <button
            type="button"
            title="Son çizimi geri al"
            disabled={strokes.length === 0}
            onClick={() => onChange(strokes.slice(0, -1))}
            className="rounded-lg bg-card p-1.5 text-ink-muted hover:text-ink disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Tüm tuvali temizle"
            disabled={strokes.length === 0}
            onClick={() => onChange([])}
            className="rounded-lg bg-card p-1.5 text-ink-muted hover:text-status-repeat disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Çizimi SVG olarak indir"
            onClick={handleDownloadSvg}
            className="rounded-lg bg-card p-1.5 text-ink-muted hover:text-ink"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Beyaz Tahta Çizim Alanı */}
      <div className="overflow-hidden rounded-xl border border-line bg-canvas">
        <svg
          ref={svgRef}
          viewBox="0 0 800 340"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-64 w-full touch-none select-none cursor-crosshair sm:h-80"
        >
          <defs>
            {(Object.keys(COLOR_MAP) as StrokeColor[]).map((c) => (
              <marker
                key={c}
                id={`wb-arrow-${markerId}-${c}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={COLOR_MAP[c]} />
              </marker>
            ))}
          </defs>

          {allStrokes.map((st) => {
            const strokeHex = COLOR_MAP[st.color] ?? COLOR_MAP.accent;
            const p0 = st.points[0] ?? [0, 0];
            const pLast = st.points[st.points.length - 1] ?? p0;
            const eraseHandler =
              tool === "eraser"
                ? () => onChange(strokes.filter((s) => s.id !== st.id))
                : undefined;

            if (st.tool === "pen") {
              return (
                <path
                  key={st.id}
                  d={pointsToSvgPath(st.points)}
                  fill="none"
                  stroke={strokeHex}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  onClick={eraseHandler}
                  className={tool === "eraser" ? "cursor-pointer hover:opacity-50" : undefined}
                />
              );
            }
            if (st.tool === "line" || st.tool === "arrow") {
              return (
                <line
                  key={st.id}
                  x1={p0[0]}
                  y1={p0[1]}
                  x2={pLast[0]}
                  y2={pLast[1]}
                  stroke={strokeHex}
                  strokeWidth={st.width}
                  markerEnd={
                    st.tool === "arrow"
                      ? `url(#wb-arrow-${markerId}-${st.color})`
                      : undefined
                  }
                  onClick={eraseHandler}
                  className={tool === "eraser" ? "cursor-pointer hover:opacity-50" : undefined}
                />
              );
            }
            if (st.tool === "rect") {
              const x = Math.min(p0[0], pLast[0]);
              const y = Math.min(p0[1], pLast[1]);
              const w = Math.max(4, Math.abs(pLast[0] - p0[0]));
              const h = Math.max(4, Math.abs(pLast[1] - p0[1]));
              return (
                <rect
                  key={st.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={8}
                  fill="none"
                  stroke={strokeHex}
                  strokeWidth={st.width}
                  onClick={eraseHandler}
                  className={tool === "eraser" ? "cursor-pointer hover:opacity-50" : undefined}
                />
              );
            }
            if (st.tool === "ellipse") {
              const cx = (p0[0] + pLast[0]) / 2;
              const cy = (p0[1] + pLast[1]) / 2;
              const rx = Math.max(4, Math.abs(pLast[0] - p0[0]) / 2);
              const ry = Math.max(4, Math.abs(pLast[1] - p0[1]) / 2);
              return (
                <ellipse
                  key={st.id}
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  fill="none"
                  stroke={strokeHex}
                  strokeWidth={st.width}
                  onClick={eraseHandler}
                  className={tool === "eraser" ? "cursor-pointer hover:opacity-50" : undefined}
                />
              );
            }
            if (st.tool === "text") {
              return (
                <text
                  key={st.id}
                  x={p0[0]}
                  y={p0[1]}
                  fill={strokeHex}
                  fontSize={15}
                  fontWeight={700}
                  onClick={eraseHandler}
                  className={tool === "eraser" ? "cursor-pointer hover:opacity-50" : undefined}
                >
                  {st.text ?? "Etiket"}
                </text>
              );
            }
            return null;
          })}
        </svg>
      </div>

      <input
        type="text"
        value={title}
        onChange={(e) => onChange(strokes, e.target.value)}
        placeholder="Çizim başlığı / açıklaması (isteğe bağlı)..."
        className="mt-2 w-full bg-transparent text-xs text-ink-muted focus:text-ink focus:outline-none"
      />
    </div>
  );
}
