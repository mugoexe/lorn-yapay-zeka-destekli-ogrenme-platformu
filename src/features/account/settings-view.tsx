"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Download, Eye, Save, Settings, Trash2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import {
  deleteUserAccountKvkkAction,
  updateUserProfileAction,
} from "@/features/account/actions";
import { AiProviderSettingsCard } from "@/features/account/ai-provider-settings-card";
import { DesktopManagerCard } from "@/features/desktop/desktop-manager-card";
import type { DesktopManagerStatus } from "@/features/desktop/service";
import {
  applyLornTheme,
  LORN_THEMES,
  type LornThemeId,
} from "@/components/layout/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface SettingsViewProps {
  profile: {
    id: string;
    name: string;
    email: string;
    role: string;
    dailyStreak: number;
    aiDailyLimit: number;
    aiProviderPref: string;
    aiModelPref: string | null;
    aiBaseUrl: string | null;
    aiKeyHint: string | null;
    createdAt: string;
    _count: {
      folders: number;
      studySets: number;
      notebooks: number;
      studyProgress: number;
      testAttempts: number;
      gameScores: number;
    };
  };
  desktopStatus?: DesktopManagerStatus | null;
}

export function SettingsView({ profile, desktopStatus }: SettingsViewProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [name, setName] = React.useState(profile.name);
  const [saving, setSaving] = React.useState(false);
  const [activeTheme, setActiveTheme] = React.useState<LornThemeId>("slate");

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const current = document.documentElement.dataset.theme as LornThemeId | undefined;
    if (current && LORN_THEMES.some((t) => t.id === current)) {
      setActiveTheme(current);
    }
  }, []);

  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateUserProfileAction({ name });
    setSaving(false);
    if (!res.ok) {
      notify(res.error ?? "Profil güncellenemedi.", "error");
      return;
    }
    notify("Profil bilgileriniz güncellendi.", "success");
    router.refresh();
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (confirmText !== "HESABIMI SIL") {
      notify("Lütfen onay kutusuna tam olarak HESABIMI SIL yazın.", "error");
      return;
    }
    setDeleting(true);
    const res = await deleteUserAccountKvkkAction({ confirmationText: confirmText });
    setDeleting(false);
    if (!res.ok) {
      notify(res.error ?? "Hesap silinemedi.", "error");
      return;
    }
    notify("Hesabınız ve tüm verileriniz kalıcı olarak silindi.", "info");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <Settings className="h-7 w-7 text-accent" />
          <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
            {tr.settings.heading}
          </h1>
        </div>
        <p className="text-sm text-ink-muted">{tr.settings.subtitle}</p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">Hesap Bilgileri</h2>
            <div className="flex items-center gap-2">
              <Badge variant="accent">{profile.role}</Badge>
              <Badge variant="default">Günlük AI Kotası: {profile.aiDailyLimit}</Badge>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-muted">Ad Soyad</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="Ad Soyad"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-muted">E-posta Adresi</label>
              <Input readOnly value={profile.email} aria-label="E-posta" className="opacity-70" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-line bg-surface p-3 text-center text-xs sm:grid-cols-6">
            <div>
              <p className="font-bold text-ink">{profile._count.studySets}</p>
              <p className="text-ink-muted">Set</p>
            </div>
            <div>
              <p className="font-bold text-ink">{profile._count.notebooks}</p>
              <p className="text-ink-muted">Not Defteri</p>
            </div>
            <div>
              <p className="font-bold text-ink">{profile._count.folders}</p>
              <p className="text-ink-muted">Klasör</p>
            </div>
            <div>
              <p className="font-bold text-ink">{profile._count.studyProgress}</p>
              <p className="text-ink-muted">SM-2 Kart</p>
            </div>
            <div>
              <p className="font-bold text-ink">{profile._count.testAttempts}</p>
              <p className="text-ink-muted">Sınav</p>
            </div>
            <div>
              <p className="font-bold text-ink">{profile._count.gameScores}</p>
              <p className="text-ink-muted">Oyun</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              disabled={saving || name.trim().length < 2}
            >
              <Save className="h-4 w-4" />
              {saving ? "Kaydediliyor..." : tr.common.save}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-accent" />
              <h2 className="text-lg font-bold text-ink">Görünüm ve Göz Konforu Teması</h2>
            </div>
            <Badge variant="default">Göz Yormayan Okuma Modları</Badge>
          </div>
          <p className="text-xs text-ink-muted">
            Uzun çalışma seanslarında göz yorgunluğunu önlemek için düşük mavi ışıklı{" "}
            <strong>Yumuşak Gece</strong>, kâğıt dokulu <strong>Sıcak Sepya</strong> veya{" "}
            <strong>Ferah Gündüz</strong> temaları arasında geçiş yapabilirsiniz (üst çubuktan da her
            an değiştirebilirsiniz).
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {LORN_THEMES.map((opt) => {
              const selected = activeTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setActiveTheme(opt.id);
                    applyLornTheme(opt.id);
                    notify(`"${opt.name}" teması uygulandı.`, "info");
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? "border-accent bg-accent-subtle"
                      : "border-line bg-surface hover:bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-ink">{opt.name}</span>
                    {selected ? <Check className="h-3.5 w-3.5 text-accent" /> : null}
                  </div>
                  <span className="mt-1 text-[10px] font-semibold text-accent">{opt.badge}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <AiProviderSettingsCard
        initialProvider={profile.aiProviderPref}
        initialModel={profile.aiModelPref}
        initialBaseUrl={profile.aiBaseUrl}
        initialKeyHint={profile.aiKeyHint}
      />

      {desktopStatus ? (
        <DesktopManagerCard initialStatus={desktopStatus} />
      ) : null}

      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-ink">{tr.settings.exportTitle}</h2>
            <p className="text-sm text-ink-muted">{tr.settings.exportDesc}</p>
          </div>
          <a href="/api/account/export" download>
            <Button variant="secondary">
              <Download className="h-4 w-4" />
              {tr.settings.exportBtn}
            </Button>
          </a>
        </div>
      </Card>

      <Card className="border-danger/45 p-6">
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-danger" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-ink">{tr.settings.deleteTitle}</h2>
              <p className="text-sm text-ink-muted">{tr.settings.deleteDesc}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-muted">
              {tr.settings.deleteConfirmHint}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="HESABIMI SIL"
                aria-label="Hesap silme onayı"
              />
              <Button
                type="submit"
                variant="danger"
                disabled={deleting || confirmText !== "HESABIMI SIL"}
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Siliniyor..." : tr.settings.deleteBtn}
              </Button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}

