"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { BookOpenText, Check, Eye, Moon, Palette, Sun } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

export type LornThemeId = "slate" | "sepia" | "light" | "midnight";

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
    id: "slate",
    name: "Yumuşak Gece (Grafit)",
    badge: "Varsayılan • Göz Dostu",
    description:
      "Mavi ışık parlaması azaltılmış nötr grafit koyu tema. Gece ve loş ışıkta uzun süreli çalışma için idealdir.",
    previewBg: "#14161B",
    previewCard: "#262B36",
    previewText: "#E5E8EF",
    previewAccent: "#5C7CFA",
  },
  {
    id: "sepia",
    name: "Sıcak Okuma (Sepya)",
    badge: "PDF & Kitap Modu",
    description:
      "E-kitap okuyucu tonlarında sıcak krem kâğıt yüzeyi. Uzun PDF özetleri ve sınav okumalarında göz yorgunluğunu sıfırlar.",
    previewBg: "#F4EFE4",
    previewCard: "#FDFAF3",
    previewText: "#23252B",
    previewAccent: "#3B56CC",
  },
  {
    id: "light",
    name: "Ferah Gündüz",
    badge: "Aydınlık Ortam",
    description: "Gün ışığında ve sınıf ortamında yüksek netlik sunan temiz akademik açık tema.",
    previewBg: "#F4F6FA",
    previewCard: "#FFFFFF",
    previewText: "#181D26",
    previewAccent: "#3B5BDB",
  },
  {
    id: "midnight",
    name: "Klasik Lacivert",
    badge: "Quizlet Gece",
    description: "Klasik koyu lacivert çalışma atmosferini yumuşatılmış kontrastla korur.",
    previewBg: "#0E0F26",
    previewCard: "#27304A",
    previewText: "#ECEFF6",
    previewAccent: "#5267F8",
  },
];

const STORAGE_KEY = "lorn-theme";

export function applyLornTheme(themeId: LornThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = themeId;
  const isLight = themeId === "sepia" || themeId === "light";
  document.documentElement.classList.toggle("dark", !isLight);
  try {
    window.localStorage.setItem(STORAGE_KEY, themeId);
  } catch {
    // Gizli sekme vb. durumlarda sessizce geç
  }
}

export function ThemeSwitcher() {
  const [open, setOpen] = React.useState(false);
  const [theme, setTheme] = React.useState<LornThemeId>("slate");

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const current = document.documentElement.dataset.theme as LornThemeId | undefined;
    if (current && LORN_THEMES.some((t) => t.id === current)) {
      setTheme(current);
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as LornThemeId | null;
      if (saved && LORN_THEMES.some((t) => t.id === saved)) {
        setTheme(saved);
        applyLornTheme(saved);
      }
    } catch {
      // Varsayılan slate kalır
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  function handleSelect(next: LornThemeId) {
    setTheme(next);
    applyLornTheme(next);
  }

  const activeMeta = LORN_THEMES.find((t) => t.id === theme) ?? LORN_THEMES[0]!;
  const Icon =
    theme === "sepia" ? BookOpenText : theme === "light" ? Sun : theme === "slate" ? Eye : Moon;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Görünüm ve göz konforu temasını değiştir"
        title={`Görünüm Teması: ${activeMeta.name}`}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-card-hover"
      >
        <Icon className="h-4 w-4 text-accent" />
        <span className="hidden lg:inline">{activeMeta.name.split(" ")[0]}</span>
        <Palette className="h-3.5 w-3.5 hidden text-ink-muted sm:inline lg:hidden" />
      </button>

      {/* The header's backdrop filter otherwise makes it the fixed dialog's containing block. */}
      {open &&
        createPortal(
          <Dialog
            open={open}
            className="flex flex-col overflow-hidden p-4 sm:p-6"
            onOpenChange={setOpen}
            title="Göz Konforu ve Görünüm Teması"
            description="Çalışma ortamınıza ve ışık seviyesine göre göz yormayan okuma paletini seçin. Seçiminiz anında uygulanır."
          >
            <div className="-m-1 grid min-h-0 gap-3 overflow-y-auto overscroll-contain p-1 sm:grid-cols-2">
              {LORN_THEMES.map((opt) => {
                const selected = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelect(opt.id)}
                    className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors ${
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
