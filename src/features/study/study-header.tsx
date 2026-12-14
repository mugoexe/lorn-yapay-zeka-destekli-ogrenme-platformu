"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  FileCheck2,
  Gamepad2,
  Grid2x2,
  Home,
  Layers,
  Rocket,
  Search,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";

export type ActiveStudyMode = "flashcards" | "learn" | "test" | "match" | "blocks" | "blast";

interface StudyHeaderProps {
  setId: string;
  setTitle: string;
  activeMode: ActiveStudyMode;
  completedCount: number;
  totalCount: number;
  onOpenSettings?: () => void;
}

export function StudyHeader({
  setId,
  setTitle,
  activeMode,
  completedCount,
  totalCount,
  onOpenSettings,
}: StudyHeaderProps) {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, []);

  const modeItems = [
    { key: "learn" as const, label: tr.study.modes.learn, href: `/sets/${setId}/learn`, icon: BookOpen },
    { key: "flashcards" as const, label: tr.study.modes.flashcards, href: `/sets/${setId}/study`, icon: Layers },
    { key: "test" as const, label: tr.study.modes.test, href: `/sets/${setId}/test`, icon: FileCheck2 },
    { key: "blocks" as const, label: tr.study.modes.blocks, href: `/sets/${setId}/blocks`, icon: Grid2x2 },
    { key: "blast" as const, label: tr.study.modes.blast, href: `/sets/${setId}/blast`, icon: Rocket },
    { key: "match" as const, label: tr.study.modes.match, href: `/sets/${setId}/match`, icon: Gamepad2 },
  ];

  const activeItem = modeItems.find((m) => m.key === activeMode) ?? modeItems[1]!;
  const ActiveIcon = activeItem.icon;
  const progressPct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface-elevated px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:bg-card"
          >
            <ActiveIcon className="h-4 w-4 text-accent" />
            <span>{activeItem.label}</span>
            <ChevronDown className="h-4 w-4 text-ink-muted" />
          </button>

          {menuOpen ? (
            <div className="absolute left-0 top-12 z-40 w-52 rounded-2xl border border-line bg-surface-elevated p-2 shadow-card">
              <ul className="space-y-1">
                {modeItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={cn(
                          "flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                          item.key === activeMode
                            ? "bg-card text-ink"
                            : "text-ink-muted hover:bg-card/60 hover:text-ink",
                        )}
                      >
                        <Icon className="h-4 w-4 text-accent" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="my-2 border-t border-line" />
              <ul className="space-y-1">
                <li>
                  <Link
                    href="/library"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm text-ink-muted hover:bg-card/60 hover:text-ink"
                  >
                    <Home className="h-4 w-4" />
                    <span>{tr.study.modes.home}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/library"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm text-ink-muted hover:bg-card/60 hover:text-ink"
                  >
                    <Search className="h-4 w-4" />
                    <span>{tr.study.modes.search}</span>
                  </Link>
                </li>
              </ul>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 text-center">
          <p className="text-sm font-bold tabular-nums text-ink">
            {completedCount} / {totalCount}
          </p>
          <p className="truncate text-xs font-medium text-ink-muted">{setTitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenSettings ? (
            <button
              type="button"
              aria-label={tr.study.settingsTitle}
              onClick={onOpenSettings}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
            >
              <Settings className="h-5 w-5" />
            </button>
          ) : null}
          <Link
            href={`/sets/${setId}`}
            aria-label={tr.common.close}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
          >
            <X className="h-5 w-5" />
          </Link>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={completedCount}
        aria-valuemin={0}
        aria-valuemax={totalCount}
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated"
      >
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
}

