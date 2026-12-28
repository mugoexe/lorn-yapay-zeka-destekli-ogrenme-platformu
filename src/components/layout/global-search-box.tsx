"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, FolderClosed, Layers, Search } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { GlobalSearchHit } from "@/server/search/global-search";

export function GlobalSearchBox() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<GlobalSearchHit[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { hits: GlobalSearchHit[] };
          setHits(data.hits ?? []);
          setOpen(true);
        }
      } catch {
        // aborted or network transient
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  React.useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onClickOutside);
    return () => window.removeEventListener("mousedown", onClickOutside);
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setOpen(false);
    if (trimmed) {
      router.push(`/library?q=${encodeURIComponent(trimmed)}`);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit}>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={query}
            onFocus={() => query.trim().length >= 2 && setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr.topbar.searchPlaceholder}
            aria-label={tr.topbar.searchPlaceholder}
            className="h-11 w-full rounded-full border border-line bg-surface-elevated pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted transition-colors focus:border-accent"
          />
        </label>
      </form>

      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto rounded-2xl border border-line bg-surface-elevated p-2 shadow-card">
          {loading ? (
            <p className="px-3 py-3 text-xs text-ink-muted">{tr.common.loading}</p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-3 text-xs text-ink-muted">{tr.topbar.searchEmpty}</p>
          ) : (
            <ul className="space-y-1">
              {hits.map((hit) => (
                <li key={`${hit.kind}-${hit.id}`}>
                  <Link
                    href={hit.href}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-card"
                  >
                    {hit.kind === "folder" ? (
                      <FolderClosed className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    ) : hit.kind === "notebook" ? (
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    ) : hit.kind === "note" ? (
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    ) : (
                      <Layers className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{hit.title}</p>
                      <p className="truncate text-xs text-ink-muted">{hit.subtitle}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

