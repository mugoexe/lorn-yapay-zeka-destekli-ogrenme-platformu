"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Pin, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NotePageTreeItem } from "./service";

interface PageTreeProps {
  pages: NotePageTreeItem[];
  activePageId?: string;
  onCreateSubpage?: (parentId: string) => void;
}

export function NotePageTree({ pages, activePageId, onCreateSubpage }: PageTreeProps) {
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({});

  const childrenMap = React.useMemo(() => {
    const byId = new Set(pages.map((p) => p.id));
    const map = new Map<string | null, NotePageTreeItem[]>();
    for (const page of pages) {
      const normalizedParent = page.parentId && byId.has(page.parentId) ? page.parentId : null;
      const bucket = map.get(normalizedParent) ?? [];
      bucket.push(page);
      map.set(normalizedParent, bucket);
    }
    return map;
  }, [pages]);

  // Aktif sayfanın tüm üst sayfalarını başlangıçta açık tut
  React.useEffect(() => {
    if (!activePageId) return;
    const byId = new Map(pages.map((p) => [p.id, p]));
    const next: Record<string, boolean> = {};
    let cursor = byId.get(activePageId);
    let hops = 0;
    while (cursor?.parentId && hops < 16) {
      next[cursor.parentId] = true;
      cursor = byId.get(cursor.parentId);
      hops += 1;
    }
    if (Object.keys(next).length > 0) {
      setExpandedIds((prev) => ({ ...prev, ...next }));
    }
  }, [activePageId, pages]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function renderLevel(parentId: string | null, depth: number): React.ReactNode {
    const items = childrenMap.get(parentId) ?? [];
    if (items.length === 0) return null;

    return (
      <ul className="space-y-0.5">
        {items.map((item) => {
          const children = childrenMap.get(item.id) ?? [];
          const hasChildren = children.length > 0;
          const isOpen = Boolean(expandedIds[item.id]);
          const isActive = item.id === activePageId;

          return (
            <li key={item.id}>
              <div
                style={{ paddingLeft: `${Math.min(depth, 6) * 12 + 6}px` }}
                className={cn(
                  "group flex items-center gap-1 rounded-xl pr-1.5 py-1.5 text-sm transition-colors",
                  isActive
                    ? "bg-accent/15 font-semibold text-ink"
                    : "text-ink-muted hover:bg-card hover:text-ink",
                )}
              >
                <button
                  type="button"
                  aria-label={isOpen ? "Alt sayfaları daralt" : "Alt sayfaları aç"}
                  onClick={() => hasChildren && toggleExpand(item.id)}
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-surface-elevated",
                    !hasChildren && "hidden",
                  )}
                >
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>

                <Link
                  href={`/notes/${item.id}`}
                  title={item.title}
                  className="flex min-w-0 flex-1 items-center gap-1.5"
                >
                  <span className="shrink-0 text-base leading-none">{item.icon}</span>
                  <span className="line-clamp-2 [overflow-wrap:anywhere]">{item.title}</span>
                </Link>

                {item.isPinned ? <Pin className="h-3 w-3 shrink-0 text-accent" /> : null}

                {onCreateSubpage ? (
                  <button
                    type="button"
                    title="Alt sayfa ekle"
                    aria-label={`${item.title} altına sayfa ekle`}
                    onClick={() => onCreateSubpage(item.id)}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted opacity-100 transition-opacity hover:bg-surface-elevated hover:text-ink lg:opacity-0 lg:focus:opacity-100 lg:group-hover:opacity-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {hasChildren && isOpen ? renderLevel(item.id, depth + 1) : null}
            </li>
          );
        })}
      </ul>
    );
  }

  return <div>{renderLevel(null, 0)}</div>;
}
