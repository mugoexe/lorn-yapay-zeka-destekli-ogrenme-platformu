"use client";

import * as React from "react";
import {
  Archive,
  CheckCircle2,
  Download,
  GitBranch,
  HardDrive,
  Loader2,
  MonitorDown,
  RefreshCw,
  Rocket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import {
  scheduleRestoreAction,
  checkGithubUpdatesAction,
  createWorkspaceBackupAction,
  installDesktopShortcutAction,
  refreshDesktopStatusAction,
  triggerAppUpgradeAction,
} from "./actions";
import type { DesktopManagerStatus, GithubUpdateCheckResult } from "./service";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DesktopManagerCard({ initialStatus }: { initialStatus: DesktopManagerStatus }) {
  const { notify } = useToast();
  const [status, setStatus] = React.useState(initialStatus);
  const [updateCheck, setUpdateCheck] = React.useState<GithubUpdateCheckResult | null>(null);
  const [busyAction, setBusyAction] = React.useState<
    null | "backup" | "check" | "upgrade" | "install"
  >(null);

  async function restore(file: string | null) {
    if (
      file &&
      !window.confirm(
        file +
          " yedeği sonraki açılışta tüm hesapların veritabanının yerine geçecek. Önce mevcut kayıtlar yedeklenecek. Medya dosyaları değişmez. Devam edilsin mi?",
      )
    )
      return;
    setBusyAction("backup");
    try {
      const res = await scheduleRestoreAction(file);
      if (!res.ok) notify(res.error, "error");
      else await reloadStatus();
    } finally {
      setBusyAction(null);
    }
  }
  async function reloadStatus() {
    const res = await refreshDesktopStatusAction();
    if (res.ok) setStatus(res.data);
  }

  async function handleCreateBackup() {
    setBusyAction("backup");
    const res = await createWorkspaceBackupAction();
    setBusyAction(null);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Anlık veritabanı yedeği oluşturuldu: ${res.data.fileName}`, "success");
    await reloadStatus();
  }

  async function handleCheckGithub() {
    setBusyAction("check");
    const res = await checkGithubUpdatesAction();
    setBusyAction(null);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setUpdateCheck(res.data);
    if (res.data.behindCount === 0) {
      notify("Uygulamanız GitHub ana dalıyla tamamen güncel!", "success");
    } else {
      notify(`GitHub üzerinde ${res.data.behindCount} yeni güncelleme bulundu.`, "info");
    }
  }

  async function handleInstallShortcut() {
    setBusyAction("install");
    const res = await installDesktopShortcutAction();
    setBusyAction(null);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify("LORN masaüstü uygulaması sistem uygulama menünüze kuruldu!", "success");
    await reloadStatus();
  }

  async function handleRunUpgrade(pullFromGithub: boolean) {
    setBusyAction("upgrade");
    notify(
      "Yeni sürüm ayrı bir klasörde derleniyor. Ardından açılış sınanacak ve yedek alınacak.",
      "info",
    );
    const res = await triggerAppUpgradeAction({ pullFromGithub });
    if (!res.ok) {
      setBusyAction(null);
      notify(res.error, "error");
      return;
    }

    if (res.data.restartingDesktopServer) {
      notify(
        `LORN v${res.data.upgradedVersion} hazır! Masaüstü motoru yeniden başlatılıyor...`,
        "success",
      );
      // Sıcak yeniden başlatmanın tamamlanmasını bekle ve ekranı tazele
      await new Promise((r) => setTimeout(r, 1200));
      for (let i = 0; i < 30; i += 1) {
        await new Promise((r) => setTimeout(r, 500));
        try {
          const ping = await fetch("/api/health", { cache: "no-store" });
          if (ping.ok) {
            window.location.reload();
            return;
          }
        } catch {
          // Yeniden başlıyor
        }
      }
      setBusyAction(null);
      window.location.reload();
      return;
    }

    setBusyAction(null);
    notify(
      `LORN v${res.data.upgradedVersion} başarıyla derlendi. Yeni sürüm açılışta kullanılacak.`,
      "success",
    );
    await reloadStatus();
  }

  return (
    <Card className="border-accent/35 p-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <HardDrive className="h-5 w-5 text-accent" />
              <h2 className="text-lg font-bold text-ink">
                Masaüstü Uygulaması, Yedekleme &amp; Güncelleme Merkezi
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Verileriniz kod klasöründen bağımsız olarak{" "}
              <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-ink">
                {status.dataDirectoryLabel}
              </code>{" "}
              dizininde saklanır. Yaptığımız tüm upgrade ve güncellemeleri veri kaybı olmadan
              buradan yönetebilirsiniz.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">v{status.version}</Badge>
            <Badge variant="default">
              {status.isDesktopMode ? "Masaüstü Uygulaması Aktif" : "Yerel Sunucu Modu"}
            </Badge>
          </div>
        </div>

        {/* Durum Özeti Kutuları */}
        <div className="grid gap-3 rounded-2xl border border-line bg-surface p-3.5 text-xs sm:grid-cols-4">
          <div>
            <p className="text-ink-muted">{status.packaged ? "Paket" : "Git dalı ve sürüm"}</p>
            <p className="mt-0.5 flex items-center gap-1 font-bold text-ink">
              <GitBranch className="h-3.5 w-3.5 text-accent" />
              {status.gitBranch} · {status.gitCommit}
            </p>
          </div>
          <div>
            <p className="text-ink-muted">Yerel Veritabanı</p>
            <p className="mt-0.5 font-bold text-ink">
              {formatBytes(status.dbByteSize)} • {status.notePageCount} Not Sayfası
            </p>
          </div>
          <div>
            <p className="text-ink-muted">Sistem Uygulama Menüsü</p>
            <p className="mt-0.5 font-bold text-ink">
              {status.desktopMenuInstalled ? "✓ Kurulu (LORN)" : "Kurulu Değil"}
            </p>
          </div>
          <div>
            <p className="text-ink-muted">Kayıtlı Yedekler</p>
            <p className="mt-0.5 font-bold text-ink">{status.backups.length} Anlık Yedek</p>
          </div>
        </div>

        {/* Eylem Düğmeleri */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!status.packaged && !status.desktopMenuInstalled ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => void handleInstallShortcut()}
            >
              {busyAction === "install" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MonitorDown className="h-4 w-4" />
              )}
              Bilgisayar Uygulama Menüsüne Kur
            </Button>
          ) : null}

          <Button
            type="button"
            variant="secondary"
            disabled={busyAction !== null}
            onClick={() => void handleCreateBackup()}
          >
            {busyAction === "backup" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Archive className="h-4 w-4" />
            )}
            Anlık Veritabanı Yedeği Al
          </Button>

          {status.packaged ? (
            <p className="text-xs text-ink-muted">
              LORN’u kapatın. Yeni sürümün{" "}
              {status.gitBranch === "Windows"
                ? "EXE"
                : status.gitBranch === "macOS"
                  ? "PKG"
                  : "RPM veya DEB"}{" "}
              dosyasına çift tıklayıp kurulumu tamamlayın.
            </p>
          ) : (
            <>
              {" "}
              <Button
                type="button"
                variant="secondary"
                disabled={busyAction !== null}
                onClick={() => void handleCheckGithub()}
              >
                {busyAction === "check" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                GitHub Güncellemelerini Denetle
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={busyAction !== null}
                onClick={() => void handleRunUpgrade(false)}
              >
                {busyAction === "upgrade" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="h-4 w-4" />
                )}
                {busyAction === "upgrade"
                  ? "Yükseltiliyor ve Derleniyor..."
                  : "Yerel Değişiklikleri Derle & Uygulamayı Yükselt"}
              </Button>
            </>
          )}
        </div>

        {/* GitHub Güncelleme Kontrolü Sonucu */}
        {updateCheck ? (
          <div className="rounded-xl border border-line bg-surface p-3.5 text-xs">
            {updateCheck.behindCount === 0 ? (
              <p className="flex items-center gap-2 font-bold text-status-easy">
                <CheckCircle2 className="h-4 w-4" />
                GitHub (origin/main @ {updateCheck.remoteCommit}) ile tamamen güncelsiniz.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-ink">
                    GitHub üzerinde {updateCheck.behindCount} yeni güncelleme mevcut:
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyAction !== null || updateCheck.dirtyWorkingTree}
                    onClick={() => void handleRunUpgrade(true)}
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    GitHub&apos;dan Çek &amp; Yükselt
                  </Button>
                </div>
                {updateCheck.dirtyWorkingTree ? (
                  <p className="text-[11px] text-status-warn">
                    Not: Yerel kod dizininizde henüz commit edilmemiş değişiklikler olduğu için
                    otomatik git pull devre dışı.
                  </p>
                ) : null}
                <ul className="space-y-1 font-mono text-[11px] text-ink-muted">
                  {updateCheck.incomingCommits.map((c) => (
                    <li key={c.hash}>
                      <span className="text-accent">{c.hash}</span> — {c.subject}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}

        <p className="text-xs text-ink-muted">
          Yedek tüm hesapların veritabanını kapsar. PDF, resim ve anahtar dosyalarını ayrıca
          saklayın.
        </p>
        {status.pendingRestore && (
          <div role="status" className="p-3 bg-surface rounded-xl text-sm">
            Geri yüklemek için tüm LORN pencerelerini kapatıp uygulamayı yeniden açın.{" "}
            <Button disabled={!!busyAction} onClick={() => void restore(null)}>
              Geri yüklemeyi iptal et
            </Button>
          </div>
        )}
        {status.backups.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Son Yerel Veritabanı Yedekleri ({status.backups.length})
            </h3>
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {status.backups.map((bk) => (
                <div
                  key={bk.fileName}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono font-semibold text-ink">{bk.fileName}</p>
                    <p className="text-[11px] text-ink-muted">
                      {new Date(bk.createdAt).toLocaleString("tr-TR")} • {formatBytes(bk.byteSize)}
                    </p>
                  </div>
                  {status.isDesktopMode && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!!busyAction || status.pendingRestore}
                      onClick={() => void restore(bk.fileName)}
                    >
                      Geri yükle
                    </Button>
                  )}
                  <a
                    href={`/api/desktop/backups/${bk.fileName}`}
                    download={bk.fileName}
                    className="inline-flex items-center gap-1 rounded-lg bg-card px-2.5 py-1 font-semibold text-accent hover:bg-card-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .db İndir
                  </a>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
