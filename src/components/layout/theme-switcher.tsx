"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Moon, Sun } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

export type LornThemeId = "paper" | "paper-dark";

export interface LornThemeOption {
  id: LornThemeId;
  name: string;
  badge: string;
  description: string;
  previewBg: string;
  previewCard: string;
  previewText: string;
  previewAccent: string;
}

export const LORN_THEMES: readonly LornThemeOption[] = [
  {
    id: "paper",
    name: "Sıcak Kâğıt",
    badge: "Açık · Varsayılan",
    description: "Kırık beyaz kâğıt, grafit metin ve koyu yeşil vurgular.",
    previewBg: "#F2EFE9",
    previewCard: "#FAF8F4",
    previewText: "#292A28",
    previewAccent: "#335750",
  },
  {
    id: "paper-dark",
    name: "Koyu Kâğıt",
    badge: "Koyu",
    description: "Sıcak grafit zemin, krem metin ve adaçayı yeşili vurgular.",
    previewBg: "#1D1E1C",
    previewCard: "#282A26",
    previewText: "#EEEAE0",
    previewAccent: "#A0C7B4",
  },
];

const STORAGE_KEY = "lorn-theme";
const THEME_EVENT = "lorn-theme-change";

function readTheme(): LornThemeId {
  return document.documentElement.dataset.theme === "paper-dark" ? "paper-dark" : "paper";
}

function subscribe(notify: () => void) {
  window.addEventListener(THEME_EVENT, notify);
  return () => window.removeEventListener(THEME_EVENT, notify);
}

// Both the toolbar and Settings read the same live selection.
export function useLornTheme() {
  const theme = React.useSyncExternalStore(subscribe, readTheme, () => "paper" as const);
  React.useEffect(() => {
    const option = LORN_THEMES.find((item) => item.id === theme);
    if (option)
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", option.previewBg);
  }, [theme]);
  return theme;
}

export function applyLornTheme(themeId: LornThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = themeId;
  document.documentElement.classList.toggle("dark", themeId === "paper-dark");
  window.dispatchEvent(new Event(THEME_EVENT));
  try {
    window.localStorage.setItem(STORAGE_KEY, themeId);
  } catch {
    // The current window can still use the theme with storage disabled.
  }
}

export function ThemeSwitcher() {
  const [open, setOpen] = React.useState(false);
  const theme = useLornTheme();

  React.useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const activeMeta = LORN_THEMES.find((t) => t.id === theme) ?? LORN_THEMES[0]!;
  const Icon = theme === "paper-dark" ? Moon : Sun;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Görünüm ve göz konforu temasını değiştir"
        title={`Görünüm Teması: ${activeMeta.name}`}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-card-hover"
      >
        <Icon className="h-4 w-4 text-accent" />
        <span className="hidden xl:inline">{activeMeta.name}</span>
      </button>

      {/* The header's backdrop filter otherwise makes it the fixed dialog's containing block. */}
      {open &&
        createPortal(
          <Dialog
            open={open}
            className="flex max-w-xl flex-col overflow-hidden p-4 sm:p-6"
            onOpenChange={setOpen}
            title="Göz Konforu ve Görünüm Teması"
            description="Seçiminiz bu cihazda saklanır."
          >
            <div className="-m-1 grid min-h-0 gap-3 overflow-y-auto overscroll-contain p-1 sm:grid-cols-2">
              {LORN_THEMES.map((opt) => {
                const selected = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => applyLornTheme(opt.id)}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-accent bg-accent-subtle"
                        : "border-line bg-card hover:bg-card-hover"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div
                        className="flex items-center justify-between rounded-xl border p-2.5"
                        style={{
                          backgroundColor: opt.previewBg,
                          borderColor: "rgba(128,128,128,0.22)",
                        }}
                      >
                        <div
                          className="rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          style={{
                            backgroundColor: opt.previewCard,
                            color: opt.previewText,
                          }}
                        >
                          Aa • LORN
                        </div>
                        <span
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: opt.previewAccent }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink">{opt.name}</p>
                        {selected ? <Check className="h-4 w-4 shrink-0 text-accent" /> : null}
                      </div>
                      <p className="text-[11px] font-semibold text-accent">{opt.badge}</p>
                      <p className="text-xs leading-relaxed text-ink-muted">{opt.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </Dialog>,
          document.body,
        )}
    </>
  );
}
