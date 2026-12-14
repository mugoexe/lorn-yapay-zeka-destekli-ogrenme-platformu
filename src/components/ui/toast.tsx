"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ToastMessage {
  id: string;
  title: string;
  variant?: "info" | "success" | "error";
}

interface ToastContextValue {
  notify: (title: string, variant?: ToastMessage["variant"]) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastMessage[]>([]);

  const notify = React.useCallback((title: string, variant: ToastMessage["variant"] = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev, { id, title, variant }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-card",
              item.variant === "success" &&
                "border-status-easy/40 bg-surface-elevated text-status-easy",
              item.variant === "error" &&
                "border-status-repeat/40 bg-surface-elevated text-status-repeat",
              (!item.variant || item.variant === "info") &&
                "border-line bg-surface-elevated text-ink",
            )}
          >
            {item.title}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return { notify: () => undefined };
  }
  return ctx;
}

