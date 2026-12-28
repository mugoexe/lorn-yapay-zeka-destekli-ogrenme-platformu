"use client";

import * as React from "react";

type NodeShape = "rect" | "round" | "diamond" | "circle";

interface DiagramNode {
  id: string;
  label: string;
  shape: NodeShape;
}

interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

interface ParsedDiagram {
  direction: "TD" | "LR";
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

function parseNodeToken(
  rawToken: string,
  nodeMap: Map<string, DiagramNode>,
): string | null {
  const token = rawToken.trim();
  if (!token) return null;

  const patterns: Array<{ regex: RegExp; shape: NodeShape }> = [
    { regex: /^([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ-]+)\(\((.+)\)\)$/, shape: "circle" },
    { regex: /^([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ-]+)\{(.+)\}$/, shape: "diamond" },
    { regex: /^([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ-]+)\((.+)\)$/, shape: "round" },
    { regex: /^([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ-]+)\[(.+)\]$/, shape: "rect" },
  ];

  for (const p of patterns) {
    const m = p.regex.exec(token);
    if (m) {
      const id = m[1]!;
      const label = (m[2] ?? id).replace(/^"|"$/g, "").trim().slice(0, 60);
      nodeMap.set(id, { id, label, shape: p.shape });
      return id;
    }
  }

  const plain = /^([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ-]+)$/.exec(token);
  if (plain) {
    const id = plain[1]!;
    if (!nodeMap.has(id)) {
      nodeMap.set(id, { id, label: id, shape: "round" });
    }
    return id;
  }

  return null;
}

export function parseMermaidFlowchart(source: string): ParsedDiagram {
  const lines = source
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("%%"));

  let direction: "TD" | "LR" = "TD";
  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];

  for (const rawLine of lines.slice(0, 80)) {
    const line = rawLine.slice(0, 300);
    const dirMatch = /^(?:graph|flowchart)\s+(TD|TB|LR)\b/i.exec(line);
    if (dirMatch) {
      direction = (dirMatch[1] ?? "TD").toUpperCase() === "LR" ? "LR" : "TD";
      continue;
    }

    // Kenar ifadeleri: A[Başla] -->|Evet| B{Kontrol} veya A -.-> B
    const edgeMatch =
      /^(.+?)\s*(-\.->|-->|==>|---)\s*(?:\|([^|]{1,40})\|\s*)?(.+)$/.exec(line);
    if (edgeMatch) {
      const fromId = parseNodeToken(edgeMatch[1] ?? "", nodeMap);
      const arrow = edgeMatch[2] ?? "-->";
      const edgeLabel = edgeMatch[3]?.trim();
      const toId = parseNodeToken(edgeMatch[4] ?? "", nodeMap);
      if (fromId && toId && edges.length < 120) {
        edges.push({
          from: fromId,
          to: toId,
          label: edgeLabel,
          dashed: arrow === "-.->",
        });
      }
      continue;
    }

    parseNodeToken(line, nodeMap);
  }

  return {
    direction,
    nodes: Array.from(nodeMap.values()).slice(0, 48),
    edges,
  };
}

export function MermaidSvgPreview({ code }: { code: string }) {
  const diagram = React.useMemo(() => parseMermaidFlowchart(code), [code]);
  const markerId = React.useId().replace(/:/g, "");

  if (diagram.nodes.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-ink-muted">
        Diyagram çizmek için Mermaid sözdizimi yazın (ör.{" "}
        <code>graph LR</code> ve <code>A[Girdi] --&gt; B[Çıktı]</code>).
      </p>
    );
  }

  // Topolojik katmanlama (döngü güvenli BFS)
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of diagram.nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of diagram.edges) {
    if (!adj.has(e.from) || !inDegree.has(e.to)) continue;
    adj.get(e.from)!.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const layerOf = new Map<string, number>();
  const queue: string[] = [];
  for (const n of diagram.nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      layerOf.set(n.id, 0);
      queue.push(n.id);
    }
  }
  if (queue.length === 0 && diagram.nodes[0]) {
    layerOf.set(diagram.nodes[0].id, 0);
    queue.push(diagram.nodes[0].id);
  }

  let head = 0;
  while (head < queue.length && head < 200) {
    const u = queue[head++]!;
    const uLayer = layerOf.get(u) ?? 0;
    for (const v of adj.get(u) ?? []) {
      if (!layerOf.has(v)) {
        layerOf.set(v, Math.min(16, uLayer + 1));
        queue.push(v);
      }
    }
  }
  for (const n of diagram.nodes) {
    if (!layerOf.has(n.id)) layerOf.set(n.id, 0);
  }

  const layers = new Map<number, DiagramNode[]>();
  let maxLayer = 0;
  for (const n of diagram.nodes) {
    const l = layerOf.get(n.id) ?? 0;
    if (l > maxLayer) maxLayer = l;
    const arr = layers.get(l) ?? [];
    arr.push(n);
    layers.set(l, arr);
  }

  const NODE_W = 152;
  const NODE_H = 48;
  const GAP_MAIN = 92;
  const GAP_CROSS = 32;
  const PAD = 32;

  const maxPerLayer = Math.max(
    1,
    ...Array.from(layers.values()).map((arr) => arr.length),
  );

  const isLR = diagram.direction === "LR";
  const width = isLR
    ? PAD * 2 + (maxLayer + 1) * NODE_W + maxLayer * GAP_MAIN
    : PAD * 2 + maxPerLayer * NODE_W + (maxPerLayer - 1) * GAP_CROSS;
  const height = isLR
    ? PAD * 2 + maxPerLayer * NODE_H + (maxPerLayer - 1) * GAP_CROSS
    : PAD * 2 + (maxLayer + 1) * NODE_H + maxLayer * GAP_MAIN;

  const coords = new Map<string, { cx: number; cy: number }>();
  for (let l = 0; l <= maxLayer; l += 1) {
    const items = layers.get(l) ?? [];
    items.forEach((node, idx) => {
      if (isLR) {
        const totalColH = items.length * NODE_H + (items.length - 1) * GAP_CROSS;
        const startY = (height - totalColH) / 2;
        coords.set(node.id, {
          cx: PAD + l * (NODE_W + GAP_MAIN) + NODE_W / 2,
          cy: startY + idx * (NODE_H + GAP_CROSS) + NODE_H / 2,
        });
      } else {
        const totalRowW = items.length * NODE_W + (items.length - 1) * GAP_CROSS;
        const startX = (width - totalRowW) / 2;
        coords.set(node.id, {
          cx: startX + idx * (NODE_W + GAP_CROSS) + NODE_W / 2,
          cy: PAD + l * (NODE_H + GAP_MAIN) + NODE_H / 2,
        });
      }
    });
  }

  return (
    <div className="overflow-x-auto rounded-xl bg-canvas/70 p-3">
      <svg
        viewBox={`0 0 ${Math.max(260, width)} ${Math.max(120, height)}`}
        className="mx-auto max-h-[420px] w-full max-w-full"
        role="img"
        aria-label="Akış diyagramı"
      >
        <defs>
          <marker
            id={`arrow-${markerId}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="rgb(var(--c-accent))" />
          </marker>
        </defs>

        {/* Kenarlar */}
        {diagram.edges.map((edge, idx) => {
          const from = coords.get(edge.from);
          const to = coords.get(edge.to);
          if (!from || !to) return null;

          const x1 = isLR
            ? from.cx + (to.cx >= from.cx ? NODE_W / 2 : -NODE_W / 2)
            : from.cx;
          const y1 = isLR
            ? from.cy
            : from.cy + (to.cy >= from.cy ? NODE_H / 2 : -NODE_H / 2);
          const x2 = isLR
            ? to.cx - (to.cx >= from.cx ? NODE_W / 2 + 4 : -(NODE_W / 2 + 4))
            : to.cx;
          const y2 = isLR
            ? to.cy
            : to.cy - (to.cy >= from.cy ? NODE_H / 2 + 4 : -(NODE_H / 2 + 4));

          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          return (
            <g key={`e-${idx}`}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgb(var(--c-accent))"
                strokeWidth={2}
                strokeDasharray={edge.dashed ? "5 4" : undefined}
                markerEnd={`url(#arrow-${markerId})`}
              />
              {edge.label ? (
                <g transform={`translate(${midX}, ${midY})`}>
                  <rect
                    x={-34}
                    y={-10}
                    width={68}
                    height={20}
                    rx={6}
                    fill="rgb(var(--c-surface-elevated))"
                    stroke="rgb(var(--c-line))"
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={10}
                    fontWeight={700}
                    fill="rgb(var(--c-ink))"
                  >
                    {edge.label.slice(0, 14)}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}

        {/* Düğümler */}
        {diagram.nodes.map((node) => {
          const pos = coords.get(node.id);
          if (!pos) return null;
          const left = pos.cx - NODE_W / 2;
          const top = pos.cy - NODE_H / 2;

          return (
            <g key={node.id}>
              {node.shape === "diamond" ? (
                <polygon
                  points={`${pos.cx},${top - 4} ${left + NODE_W + 6},${pos.cy} ${pos.cx},${top + NODE_H + 4} ${left - 6},${pos.cy}`}
                  fill="rgb(var(--c-card))"
                  stroke="rgb(var(--c-accent))"
                  strokeWidth={1.8}
                />
              ) : node.shape === "circle" ? (
                <rect
                  x={left}
                  y={top}
                  width={NODE_W}
                  height={NODE_H}
                  rx={24}
                  fill="rgb(var(--c-card))"
                  stroke="rgb(var(--c-accent))"
                  strokeWidth={1.8}
                />
              ) : (
                <rect
                  x={left}
                  y={top}
                  width={NODE_W}
                  height={NODE_H}
                  rx={node.shape === "round" ? 12 : 4}
                  fill="rgb(var(--c-card))"
                  stroke="rgb(var(--c-line))"
                  strokeWidth={1.6}
                />
              )}
              <text
                x={pos.cx}
                y={pos.cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={12}
                fontWeight={700}
                fill="rgb(var(--c-ink))"
              >
                {node.label.length > 20
                  ? `${node.label.slice(0, 19)}…`
                  : node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
