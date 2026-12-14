"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  FileCheck2,
  FolderClosed,
  FolderPlus,
  Gamepad2,
  GraduationCap,
  Home,
  Layers,
  Menu,
  Plus,
  Search,
  Sparkles,
  Users,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const mainNav: NavItem[] = [
  { href: "/", label: tr.sidebar.home, icon: Home },
  { href: "/?tab=groups", label: tr.sidebar.studyGroups, icon: Users },
  { href: "/?tab=games", label: tr.sidebar.games, icon: Gamepad2 },
  { href: "/?tab=notifications", label: tr.sidebar.notifications, icon: Bell },
];

const libraryNav: NavItem[] = [
  { href: "/?tab=flashcards", label: tr.sidebar.flashcards, icon: Layers },
  { href: "/?tab=notebooks", label: tr.sidebar.notebooks, icon: BookOpen },
  { href: "/?tab=activities", label: tr.sidebar.activities, icon: Workflow },
  { href: "/?tab=classes", label: tr.sidebar.classes, icon: GraduationCap },
  { href: "/?tab=folders", label: tr.sidebar.folders, icon: FolderClosed },
  { href: "/?tab=tests", label: tr.sidebar.practiceTests, icon: FileCheck2 },
];

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={tr.topbar.toggleSidebar}
            onClick={() => {
              setCollapsed((prev) => !prev);
              setMobileOpen((prev) => !prev);
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-base font-extrabold text-ink shadow-glow">
              L
            </span>
            <span className="text-lg font-extrabold tracking-wide">{tr.brand.name}</span>
          </Link>
        </div>

        <div className="hidden max-w-xl flex-1 md:block">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              placeholder={tr.topbar.searchPlaceholder}
              aria-label={tr.topbar.searchPlaceholder}
              className="h-11 w-full rounded-full border border-line bg-surface-elevated pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted transition-colors focus:border-accent"
            />
          </label>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge variant="accent" className="hidden sm:inline-flex">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            {tr.topbar.studioModeBadge}
          </Badge>
          <Button size="icon" variant="primary" aria-label={tr.topbar.quickCreate}>
            <Plus className="h-5 w-5" />
          </Button>
          <div
            role="img"
            aria-label={tr.topbar.profileLabel}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-xs font-bold text-ink"
          >
            MÜ
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          aria-label="Ana navigasyon"
          className={cn(
            "fixed inset-y-16 left-0 z-20 flex w-64 flex-col justify-between border-r border-line bg-surface p-3 transition-transform lg:static lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
            collapsed && "lg:w-20",
          )}
        >
          <nav className="space-y-5 overflow-y-auto">
            <ul className="space-y-1">
              {mainNav.map((item) => {
                const Icon = item.icon;
                const active = item.href === pathname;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-surface-elevated text-ink"
                          : "text-ink-muted hover:bg-surface-elevated/70 hover:text-ink",
                      )}
                    >
                      <Icon className="h-5 w-5 shrink-0 text-accent" />
                      <span className={cn(collapsed && "lg:hidden")}>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-line pt-4">
              <p
                className={cn(
                  "mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted",
                  collapsed && "lg:hidden",
                )}
              >
                {tr.sidebar.librarySection}
              </p>
              <ul className="space-y-1">
                {libraryNav.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === 0;
                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-card text-accent"
                            : "text-ink-muted hover:bg-surface-elevated/70 hover:text-ink",
                        )}
                      >
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className={cn(collapsed && "lg:hidden")}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="border-t border-line pt-4">
              <p
                className={cn(
                  "mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted",
                  collapsed && "lg:hidden",
                )}
              >
                {tr.sidebar.pinnedSection}
              </p>
              <button
                type="button"
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
              >
                <FolderPlus className="h-5 w-5 shrink-0 text-accent" />
                <span className={cn(collapsed && "lg:hidden")}>{tr.sidebar.newFolder}</span>
              </button>
            </div>
          </nav>
        </aside>

        {mobileOpen ? (
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-10 bg-canvas/60 lg:hidden"
          />
        ) : null}

        <main className="flex-1 px-4 pb-24 pt-8 sm:px-8 lg:px-12">{children}</main>
      </div>
    </div>
  );
}

