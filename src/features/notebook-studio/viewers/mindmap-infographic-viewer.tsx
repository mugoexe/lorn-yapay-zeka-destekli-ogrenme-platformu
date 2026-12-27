"use client";

import * as React from "react";
import type { StudioInfographicOutput, StudioMindMapOutput } from "@/server/ai/schemas/studio";
import { Badge } from "@/components/ui/badge";

export function MindMapViewer({ data }: { data: StudioMindMapOutput }) {
  const [selectedBranchId, setSelectedBranchId] = React.useState<string | null>(null);
  const branches = data.branches;
  const selected = branches.find((b) => b.id === selectedBranchId);
  const [chosen, choose] = React.useState("");
  const links = data.links?.filter(
    (l) =>
      !selected || selected.children.some((c) => [l.from, l.to].includes(c.split(" · s.")[0]!)),
  );
  const concepts = [...new Set(links?.flatMap((l) => [l.from, l.to]))];
  const focus = concepts.includes(chosen)
    ? chosen
    : concepts
        .slice()
        .sort(
          (a, b) =>
            (links?.filter((l) => l.from === b || l.to === b).length ?? 0) -
            (links?.filter((l) => l.from === a || l.to === a).length ?? 0),
        )[0];
  const near = links?.filter((l) => l.from === focus || l.to === focus) ?? [];
  const svgHeight = Math.max(300, branches.length * 88);
  const rootY = svgHeight / 2;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-line bg-canvas p-4">
        <svg
          viewBox={`0 0 760 ${svgHeight}`}
          className="h-auto min-w-[640px] w-full"
          role="img"
          aria-label={`${data.rootTopic} zihin haritası`}
        >
          {/* Kökten dallara Bezier bağlantı çizgileri */}
          {branches.map((branch, idx) => {
            const targetY = 48 + idx * ((svgHeight - 96) / Math.max(1, branches.length - 1));
            const isHighlighted = !selectedBranchId || selectedBranchId === branch.id;
            return (
              <path
                key={`edge-${branch.id}`}
                d={`M 230 ${rootY} C 310 ${rootY}, 310 ${targetY}, 390 ${targetY}`}
                fill="none"
                stroke={isHighlighted ? "#4255FF" : "rgba(147,155,180,0.28)"}
                strokeWidth={isHighlighted ? 2.5 : 1.5}
              />
            );
          })}

          {/* Kök Düğüm */}
          <g transform={`translate(24, ${rootY - 28})`}>
            <rect width="206" height="56" rx="14" fill="#4255FF" />
            <text x="103" y="33" textAnchor="middle" fill="#F6F7FB" fontSize="13" fontWeight="700">
              {data.rootTopic.slice(0, 26)}
            </text>
          </g>

          {/* Dal Düğümleri */}
          {branches.map((branch, idx) => {
            const targetY = 48 + idx * ((svgHeight - 96) / Math.max(1, branches.length - 1));
            const active = selectedBranchId === branch.id;
            return (
              <g
                key={branch.id}
                transform={`translate(390, ${targetY - 22})`}
                onClick={() =>
                  setSelectedBranchId((prev) => (prev === branch.id ? null : branch.id))
                }
                tabIndex={0}
                role="button"
                aria-pressed={active}
                aria-label={branch.label}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedBranchId(active ? null : branch.id);
                  }
                }}
                className="cursor-pointer"
              >
                <rect
                  width="340"
                  height="44"
                  rx="12"
                  fill={active ? "#2E3856" : "#1A1D3B"}
                  stroke={active ? "#18AE79" : "#4255FF"}
                  strokeWidth="1.5"
                />
                <text x="16" y="26" fill="#F6F7FB" fontSize="12" fontWeight="600">
                  {branch.label.slice(0, 44)} ({branch.children.length})
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {data.links?.length ? (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">
              Kavram bağlantıları · {near.length} / {links?.length}
            </h3>
            {selected && (
              <button
                type="button"
                className="text-xs text-accent"
                onClick={() => setSelectedBranchId(null)}
              >
                Tüm bağlantıları göster
              </button>
            )}
          </div>
          {focus && (
            <div className="rounded-xl border border-line bg-canvas p-3">
              <label className="text-xs font-semibold">
                Bağlantıları incele
                <select
                  className="ml-2 max-w-full rounded-lg border border-line bg-card px-2 py-1 text-ink"
                  value={focus}
                  onChange={(e) => choose(e.target.value)}
                >
                  {concepts.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <div className="mt-3 space-y-2">
                {near.map((link, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 text-center text-xs"
                  >
                    {[link.from, link.to].map((name, j) => (
                      <React.Fragment key={name}>
                        {j === 1 && <span className="text-ink-muted">{link.kind} →</span>}
                        <button
                          type="button"
                          aria-pressed={name === focus}
                          onClick={() => choose(name)}
                          className={
                            "rounded-lg border border-line px-1 py-2 break-words " +
                            (name === focus ? "bg-accent text-ink-on" : "bg-card text-ink")
                          }
                        >
                          {name}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
          {!links?.length && (
            <p className="text-xs">Bu dal için metinde açık bağlantı bulunamadı.</p>
          )}
          {near.map((l, i) => (
            <details
              key={l.from + l.to + i}
              className="rounded-xl border border-line bg-card px-3 py-2 text-xs"
            >
              <summary className="cursor-pointer font-semibold leading-6">
                {l.from}{" "}
                <span className="text-accent">
                  →{" "}
                  {l.kind === "Tanım"
                    ? "tanımında"
                    : l.kind === "Örnek"
                      ? "örneğinde"
                      : "gerekçesinde"}{" "}
                  geçiyor →
                </span>{" "}
                {l.to}
              </summary>
              <p className="my-2 leading-relaxed">{l.evidence}</p>
              <p className="break-all text-ink-muted">{l.sourceRef}</p>
            </details>
          ))}
        </section>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {branches
          .filter((b) => !selectedBranchId || b.id === selectedBranchId)
          .map((branch) => (
            <div
              key={`detail-${branch.id}`}
              className="rounded-xl border border-line bg-card p-3.5"
            >
              <p className="text-xs font-extrabold text-accent">{branch.label}</p>
              <ul className="mt-2 space-y-1 text-xs text-ink">
                {branch.children.map((child, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-status-easy" />
                    <span>{child}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
      </div>
    </div>
  );
}

export function InfographicViewer({ data }: { data: StudioInfographicOutput }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-accent/40 bg-canvas p-5 text-center">
        <h3 className="text-xl font-extrabold text-ink">{data.headline}</h3>
        <p className="mt-1 text-xs text-ink-muted">{data.subtitle}</p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        {data.blocks.map((block, idx) => (
          <div
            key={`${block.title}-${idx}`}
            className="flex flex-col justify-between gap-2 rounded-2xl border border-line bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-black tabular-nums text-accent">
                {block.symbolOrMetric}
              </span>
              <Badge variant="default">{block.tag}</Badge>
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-ink">{block.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{block.explanation}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default MindMapViewer;
