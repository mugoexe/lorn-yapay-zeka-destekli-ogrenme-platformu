"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChartNoAxesCombined,
  Bell,
  BookOpen,
  FileCheck2,
  FileText,
  FolderClosed,
  FolderPlus,
  Gamepad2,
  GraduationCap,
  Home,
  Layers,
  LogOut,
  Menu,
  Pin,
  Plus,
  Settings,
  ShieldCheck,
  CalendarDays,
  Users,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/i18n/tr";
import { AskLornFab } from "./ask-lorn-fab";
import { LornMark } from "@/components/layout/lorn-mark";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { GlobalSearchBox } from "@/components/layout/global-search-box";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { PwaInstallButton } from "@/components/pwa/pwa-manager";
import { createFolderAction } from "@/features/library/actions";
import { logoutUserAction } from "@/features/auth/actions";
import type { AuthenticatedActor } from "@/server/auth";

export interface PinnedFolderLink {
  id: string;
  name: string;
}

interface SidebarShellProps {
  actor: AuthenticatedActor | null;
  pinnedFolders: PinnedFolderLink[];
  unreadNotificationCount?: number;
  children: React.ReactNode;
}

const mainNav = [
  { href: "/library", label: tr.sidebar.home, icon: Home },
  { href: "/progress", label: "Gelişimim", icon: ChartNoAxesCombined },
  { href: "/groups", label: tr.sidebar.studyGroups, icon: Users },
  { href: "/games", label: tr.sidebar.games, icon: Gamepad2 },
  {
    href: "/notifications",
    label: tr.sidebar.notifications,
    icon: Bell,
    badgeKey: "notifications" as const,
  },
];

const studyNav = [
  { href: "/today", label: "Bugün", icon: CalendarDays },
  { href: "/notebooks", label: tr.sidebar.notebooks, icon: BookOpen },
  { href: "/notes", label: tr.sidebar.notes, icon: FileText },
  { href: "/library?tab=flashcards", label: tr.sidebar.flashcards, icon: Layers },
];

const libraryNav = [
  {
    href: "/library?tab=activities",
    matchPath: "",
    tabKey: "activities",
    label: tr.sidebar.activities,
    icon: Workflow,
  },
  {
    href: "/classes",
    matchPath: "/classes",
    tabKey: "",
    label: tr.sidebar.classes,
    icon: GraduationCap,
  },
  {
    href: "/library?tab=folders",
    matchPath: "",
    tabKey: "folders",
    label: tr.sidebar.folders,
    icon: FolderClosed,
  },
  {
    href: "/library?tab=tests",
    matchPath: "",
    tabKey: "tests",
    label: tr.sidebar.practiceTests,
    icon: FileCheck2,
  },
];

function SearchParamTabWatcher({ onTab }: { onTab: (tab: string | null) => void }) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  React.useEffect(() => {
    onTab(tab);
  }, [tab, onTab]);
  return null;
}

export function SidebarShell({
  actor,
  pinnedFolders,
  unreadNotificationCount = 0,
  children,
}: SidebarShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useToast();
  const [activeQueryTab, setActiveQueryTab] = React.useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [folderDialogOpen, setFolderDialogOpen] = React.useState(false);
  const [folderName, setFolderName] = React.useState("");
  const [folderDesc, setFolderDesc] = React.useState("");
  const [pinOnCreate, setPinOnCreate] = React.useState(true);
  const [savingFolder, setSavingFolder] = React.useState(false);

  const initials = actor
    ? actor.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!actor) {
      setFolderDialogOpen(false);
      router.push("/login");
      return;
    }
    setSavingFolder(true);
    const res = await createFolderAction({
      name: folderName,
      description: folderDesc,
      isPinned: pinOnCreate,
    });
    setSavingFolder(false);
    if (!res.ok) {
      notify(res.error ?? "Klasör oluşturulamadı.", "error");
      return;
    }
    setFolderName("");
    setFolderDesc("");
    setFolderDialogOpen(false);
    notify(`"${res.data?.name}" klasörü oluşturuldu.`, "success");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <React.Suspense fallback={null}>
        <SearchParamTabWatcher onTab={setActiveQueryTab} />
      </React.Suspense>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-1 border-b border-line bg-surface px-2 sm:gap-3 sm:px-4">
        <div className="flex items-center justify-between gap-1 sm:gap-3 lg:w-[196px]">
          <button
            type="button"
            aria-label={tr.topbar.toggleSidebar}
            onClick={() => {
              if (window.matchMedia("(min-width: 1024px)").matches) setCollapsed((prev) => !prev);
              else setMobileOpen((prev) => !prev);
            }}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link
            href="/library"
            aria-label={tr.brand.name}
            className="flex items-center gap-2.5 lg:order-first"
          >
            <LornMark size={38} />
            <span className="hidden text-xl font-extrabold tracking-tight min-[380px]:inline">
              {tr.brand.name}
            </span>
          </Link>
        </div>

        <div className="hidden min-w-0 flex-1 md:block lg:pl-4">
          <GlobalSearchBox />
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <AskLornFab isAuthenticated={Boolean(actor)} />
          <ThemeSwitcher />
          <Link
            href={actor ? "/sets/new" : "/login"}
            aria-label={tr.topbar.quickCreate}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-line bg-card text-ink transition-colors hover:bg-card-hover"
          >
            <Plus className="h-5 w-5" />
          </Link>

          {actor ? (
            <div className="flex items-center gap-2">
              <div
                title={`${actor.name} (${actor.role})`}
                className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-xs font-bold text-ink"
              >
                {initials}
              </div>
              <form action={logoutUserAction}>
                <Button type="submit" variant="ghost" size="sm" aria-label={tr.topbar.logoutBtn}>
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">{tr.topbar.logoutBtn}</span>
                </Button>
              </form>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  {tr.topbar.loginBtn}
                </Button>
              </Link>
              <Link href="/register" className="hidden sm:block">
                <Button variant="secondary" size="sm">
                  {tr.topbar.registerBtn}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          aria-label="Ana navigasyon"
          className={cn(
            "fixed bottom-0 left-0 top-16 z-20 flex w-56 shrink-0 flex-col justify-between border-r border-line bg-surface p-3 transition-transform lg:sticky lg:h-[calc(100dvh-4rem)] lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
            collapsed && "lg:w-20",
          )}
        >
          <nav className="min-h-0 space-y-4 overflow-y-auto">
            <ul className="space-y-1 border-b border-line pb-4">
              {studyNav
                .filter((item) => actor || item.href !== "/today")
                .map(({ href, label, icon: Icon }) => {
                  const active = href.includes("?")
                    ? pathname.startsWith("/sets/") ||
                      (pathname === "/library" && activeQueryTab === "flashcards")
                    : pathname === href || pathname.startsWith(href + "/");
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        title={label}
                        aria-label={label}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-[46px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
                          active ? "bg-card text-accent" : "text-ink hover:bg-card-hover",
                        )}
                      >
                        <Icon className="h-5 w-5 shrink-0" />
                        <span className={cn(collapsed && "lg:hidden")}>{label}</span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
            <ul className="space-y-1">
              {mainNav
                .filter((item) => actor || !["/progress", "/today"].includes(item.href))
                .map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/library"
                      ? (pathname === "/" || pathname === "/library") && !activeQueryTab
                      : pathname.startsWith(item.href);
                  const showUnread =
                    item.badgeKey === "notifications" && unreadNotificationCount > 0;
                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex min-h-[44px] items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-card text-accent"
                            : "text-ink-muted hover:bg-surface-elevated/70 hover:text-ink",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-5 w-5 shrink-0" />
                          <span className={cn(collapsed && "lg:hidden")}>{item.label}</span>
                        </span>
                        {showUnread ? (
                          <span
                            aria-label={`${unreadNotificationCount} okunmamış bildirim`}
                            className={cn(
                              "inline-flex min-w-[22px] items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-extrabold text-ink-on",
                              collapsed && "lg:hidden",
                            )}
                          >
                            {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                          </span>
                        ) : null}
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
                {libraryNav.map((item) => {
                  const Icon = item.icon;
                  const active = item.tabKey
                    ? pathname === "/library" &&
                      (activeQueryTab ? activeQueryTab === item.tabKey : false)
                    : item.matchPath !== "" && pathname.startsWith(item.matchPath);
                  return (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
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
              <ul className="space-y-1">
                {pinnedFolders.map((folder) => (
                  <li key={folder.id}>
                    <Link
                      href={`/library?tab=flashcards&folderId=${folder.id}`}
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-1.5 text-sm text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
                    >
                      <Pin className="h-4 w-4 shrink-0 text-accent" />
                      <span className={cn("truncate", collapsed && "lg:hidden")}>
                        {folder.name}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setFolderDialogOpen(true)}
                className="mt-1 flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
              >
                <FolderPlus className="h-5 w-5 shrink-0" />
                <span className={cn(collapsed && "lg:hidden")}>{tr.sidebar.newFolder}</span>
              </button>
            </div>
          </nav>

          <div className="mt-4 space-y-1 border-t border-line pt-3">
            <PwaInstallButton collapsed={collapsed} />
            {actor ? (
              <>
                {actor.role === "ADMIN" ? (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                      pathname.startsWith("/admin")
                        ? "bg-card text-accent"
                        : "text-ink-muted hover:bg-surface-elevated hover:text-ink",
                    )}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
                    <span className={cn(collapsed && "lg:hidden")}>{tr.sidebar.admin}</span>
                  </Link>
                ) : null}
                <Link
                  href="/settings"
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                    pathname.startsWith("/settings")
                      ? "bg-card text-accent"
                      : "text-ink-muted hover:bg-surface-elevated hover:text-ink",
                  )}
                >
                  <Settings className="h-4 w-4 shrink-0 text-ink-muted" />
                  <span className={cn(collapsed && "lg:hidden")}>{tr.sidebar.settings}</span>
                </Link>
              </>
            ) : null}
          </div>
        </aside>

        {mobileOpen ? (
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 top-16 z-10 bg-canvas/60 lg:hidden"
          />
        ) : null}

        <main className="min-w-0 flex-1 p-3 sm:p-5 xl:p-6">{children}</main>
      </div>

      <Dialog
        open={folderDialogOpen}
        onOpenChange={setFolderDialogOpen}
        title={tr.sidebar.newFolder}
        description="Bilgi kartı setlerinizi ve PDF kaynak defterlerinizi gruplayın."
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <Input
            required
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="Örn. Yapay Zekâ ve Bulut Teknolojileri"
            aria-label="Klasör adı"
          />
          <Input
            value={folderDesc}
            onChange={(e) => setFolderDesc(e.target.value)}
            placeholder="Kısa açıklama (isteğe bağlı)"
            aria-label="Klasör açıklaması"
          />
          <div className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3">
            <span className="text-sm font-medium text-ink">{tr.library.pinFolder}</span>
            <Switch
              checked={pinOnCreate}
              onCheckedChange={setPinOnCreate}
              label={tr.library.pinFolder}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setFolderDialogOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={savingFolder || folderName.trim().length === 0}
            >
              {tr.common.save}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
