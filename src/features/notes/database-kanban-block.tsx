"use client";

import * as React from "react";
import { Kanban, Plus, Table as TableIcon, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DatabaseItem } from "./schemas";

const COLUMNS: Array<{
  status: DatabaseItem["status"];
  label: string;
  dotClass: string;
}> = [
  { status: "TODO", label: "Yapılacak", dotClass: "bg-ink-muted" },
  { status: "IN_PROGRESS", label: "Çalışılıyor", dotClass: "bg-amber-400" },
  { status: "DONE", label: "Tamamlandı", dotClass: "bg-emerald-400" },
];

const PRIORITY_LABELS: Record<DatabaseItem["priority"], { label: string; cls: string }> = {
  LOW: { label: "Düşük", cls: "bg-surface text-ink-muted" },
  MEDIUM: { label: "Orta", cls: "bg-amber-500/20 text-amber-300" },
  HIGH: { label: "Yüksek", cls: "bg-rose-500/20 text-rose-300" },
};

export function DatabaseKanbanBlock({
  title,
  view,
  items,
  onChange,
}: {
  title: string;
  view: "kanban" | "table";
  items: DatabaseItem[];
  onChange: (patch: {
    title?: string;
    dbView?: "kanban" | "table";
    dbItems?: DatabaseItem[];
  }) => void;
}) {
  const [filterStatus, setFilterStatus] = React.useState<
    "ALL" | DatabaseItem["status"]
  >("ALL");

  function addItem(status: DatabaseItem["status"] = "TODO") {
    if (items.length >= 120) return;
    const next: DatabaseItem = {
      id: `db_${Date.now().toString(36)}_${items.length}`,
      title: "Yeni konu / ödev",
      status,
      priority: "MEDIUM",
      tag: "Ders",
    };
    onChange({ dbItems: [...items, next] });
  }

  function patchItem(id: string, patch: Partial<DatabaseItem>) {
    onChange({
      dbItems: items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  }

  function removeItem(id: string) {
    onChange({ dbItems: items.filter((it) => it.id !== id) });
  }

  const visibleItems =
    filterStatus === "ALL"
      ? items
      : items.filter((it) => it.status === filterStatus);

  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5">
      {/* Üst Başlık ve Görünüm Değiştirici */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Çalışma Veritabanı Başlığı (ör. Vize Konu Takibi)..."
          className="min-w-0 flex-1 bg-transparent text-sm font-extrabold text-ink focus:outline-none"
        />

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-canvas p-1 text-xs">
            <button
              type="button"
              onClick={() => onChange({ dbView: "kanban" })}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition-colors",
                view === "kanban"
                  ? "bg-accent text-ink-on"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => onChange({ dbView: "table" })}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition-colors",
                view === "table"
                  ? "bg-accent text-ink-on"
                  : "text-ink-muted hover:text-ink",
              )}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Tablo
            </button>
          </div>

          <button
            type="button"
            onClick={() => addItem("TODO")}
            className="inline-flex items-center gap-1 rounded-xl bg-accent px-2.5 py-1.5 text-xs font-bold text-ink-on hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Kayıt
          </button>
        </div>
      </div>

      {view === "kanban" ? (
        <div className="grid gap-3 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const colItems = items.filter((it) => it.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-xl border border-line bg-canvas/70 p-2.5"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                    <span className={cn("h-2 w-2 rounded-full", col.dotClass)} />
                    {col.label} ({colItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => addItem(col.status)}
                    className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
                    title={`${col.label} sütununa ekle`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  {colItems.map((it) => (
                    <div
                      key={it.id}
                      className="space-y-2 rounded-xl border border-line bg-card p-2.5"
                    >
                      <input
                        type="text"
                        value={it.title}
                        onChange={(e) =>
                          patchItem(it.id, { title: e.target.value })
                        }
                        className="w-full bg-transparent text-xs font-bold text-ink focus:outline-none"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                        <select
                          value={it.priority}
                          onChange={(e) =>
                            patchItem(it.id, {
                              priority: e.target.value as DatabaseItem["priority"],
                            })
                          }
                          aria-label="Öncelik"
                          className={cn(
                            "rounded-md px-1.5 py-0.5 font-bold focus:outline-none",
                            PRIORITY_LABELS[it.priority].cls,
                          )}
                        >
                          <option value="LOW">Düşük</option>
                          <option value="MEDIUM">Orta</option>
                          <option value="HIGH">Yüksek</option>
                        </select>

                        <select
                          value={it.status}
                          onChange={(e) =>
                            patchItem(it.id, {
                              status: e.target.value as DatabaseItem["status"],
                            })
                          }
                          aria-label="Durum"
                          className="rounded-md bg-surface px-1.5 py-0.5 text-ink-muted focus:outline-none"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.status} value={c.status}>
                              {c.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          aria-label="Kaydı sil"
                          className="text-ink-muted hover:text-status-repeat"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {(
              [
                { id: "ALL", label: `Tümü (${items.length})` },
                { id: "TODO", label: "Yapılacak" },
                { id: "IN_PROGRESS", label: "Çalışılıyor" },
                { id: "DONE", label: "Tamamlandı" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={cn(
                  "rounded-full px-2.5 py-1 font-bold",
                  filterStatus === f.id
                    ? "bg-accent text-ink-on"
                    : "bg-card text-ink-muted hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-line bg-canvas">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-elevated font-bold text-ink-muted">
                  <th className="p-2">Konu / Görev</th>
                  <th className="p-2">Durum</th>
                  <th className="p-2">Öncelik</th>
                  <th className="p-2">Etiket</th>
                  <th className="w-8 p-2" />
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((it) => (
                  <tr
                    key={it.id}
                    className="border-b border-line last:border-b-0"
                  >
                    <td className="p-2">
                      <input
                        type="text"
                        value={it.title}
                        onChange={(e) =>
                          patchItem(it.id, { title: e.target.value })
                        }
                        className="w-full bg-transparent font-semibold text-ink focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={it.status}
                        onChange={(e) =>
                          patchItem(it.id, {
                            status: e.target.value as DatabaseItem["status"],
                          })
                        }
                        className="rounded bg-surface px-2 py-1 text-ink focus:outline-none"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.status} value={c.status}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <select
                        value={it.priority}
                        onChange={(e) =>
                          patchItem(it.id, {
                            priority: e.target.value as DatabaseItem["priority"],
                          })
                        }
                        className={cn(
                          "rounded px-2 py-1 font-bold focus:outline-none",
                          PRIORITY_LABELS[it.priority].cls,
                        )}
                      >
                        <option value="LOW">Düşük</option>
                        <option value="MEDIUM">Orta</option>
                        <option value="HIGH">Yüksek</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={it.tag ?? ""}
                        onChange={(e) =>
                          patchItem(it.id, { tag: e.target.value.slice(0, 48) })
                        }
                        placeholder="Etiket..."
                        className="w-24 bg-transparent text-ink-muted focus:text-ink focus:outline-none"
                      />
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => removeItem(it.id)}
                        className="text-ink-muted hover:text-status-repeat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
