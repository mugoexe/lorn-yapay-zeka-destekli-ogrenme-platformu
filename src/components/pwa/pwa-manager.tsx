"use client";

import * as React from "react";
import { Download, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaLifecycleManager() {
  const [waitingWorker, setWaitingWorker] = React.useState<ServiceWorker | null>(null);
  const [isOffline, setIsOffline] = React.useState(false);
  const userRequestedUpdateRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const checkServerReachable = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        setIsOffline(!res.ok);
      } catch {
        setIsOffline(true);
      }
    };

    const onOnline = () => setIsOffline(false);
    const onOffline = () => {
      void checkServerReachable();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    let refreshing = false;
    const onControllerChange = () => {
      // Yalnızca kullanıcı "Güncelle" düğmesine bastığında sayfayı yenile;
      // ilk kez Service Worker kurulumunda veya sınav ortasında formu sıfırlama!
      if (!userRequestedUpdateRef.current || refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            setWaitingWorker(registration.waiting);
          }
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              }
            });
          });
        })
        .catch(() => {
          // Geliştirme veya desteklenmeyen bağlamda sessizce geç
        });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
    };
  }, []);

  function applyUpdateNow() {
    if (!waitingWorker) return;
    userRequestedUpdateRef.current = true;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }

  return (
    <>
      {isOffline ? (
        <div
          role="status"
          className="no-print fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full border border-status-warn/50 bg-surface-elevated px-3.5 py-1.5 text-xs font-bold text-status-warn shadow-card"
        >
          <WifiOff className="h-3.5 w-3.5" />
          <span>Çevrimdışı Mod — Önbellekteki kartlarla çalışabilirsiniz</span>
        </div>
      ) : null}

      {waitingWorker ? (
        <div
          role="alert"
          className="no-print fixed bottom-5 right-5 z-50 flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-accent bg-surface-elevated p-4 text-ink shadow-card"
        >
          <div className="space-y-0.5">
            <p className="text-xs font-extrabold text-accent">Yeni LORN Güncellemesi Hazır</p>
            <p className="text-xs text-ink-muted">
              Yeni özellikler indirildi. Verileriniz korunarak anında geçiş yapabilirsiniz.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={applyUpdateNow}>
            <RefreshCw className="h-3.5 w-3.5" />
            Güncelle
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function PwaInstallButton({ collapsed = false }: { collapsed?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (isStandalone) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return;
    }
    setHelpOpen(true);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Uygulamayı Cihaza Yükle"
        onClick={handleInstallClick}
        className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink"
      >
        <Download className="h-4 w-4 shrink-0 text-status-easy" />
        <span className={collapsed ? "lg:hidden" : undefined}>Uygulamayı yükle</span>
      </button>

      <Dialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        title="LORN Uygulamasını Cihazınıza Yükleyin"
        description="LORN, mağazaya ihtiyaç duymadan masaüstü ve mobil cihazlara doğrudan kurulabilen açık kaynaklı bir uygulamadır."
      >
        <div className="space-y-3 text-xs leading-relaxed text-ink-muted">
          <div className="rounded-xl border border-line bg-card p-3.5">
            <p className="font-bold text-ink">Masaüstü (Chrome / Edge / Brave):</p>
            <p className="mt-1">
              Adres çubuğunun sağındaki <strong>Uygulamayı Yükle</strong> simgesine tıklayın.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-card p-3.5">
            <p className="font-bold text-ink">Android & iOS (Mobil):</p>
            <p className="mt-1">
              Tarayıcı menüsünden <strong>Paylaş → Ana Ekrana Ekle</strong> seçeneğine dokunun.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-card p-3.5">
            <p className="font-bold text-ink">Yerel Masaüstü Sürümü (Açık Kaynak Electron):</p>
            <p className="mt-1">
              Proje kök dizininde <code className="text-accent">npm run desktop:start</code>{" "}
              komutuyla yerel SQLite veritabanlı bağımsız masaüstü penceresinde çalıştırabilirsiniz.
            </p>
          </div>
        </div>
      </Dialog>
    </>
  );
}
