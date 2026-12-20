"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Cpu, KeyRound, Loader2, PlugZap, Save } from "lucide-react";
import {
  updateUserAiSettingsAction,
  verifyUserAiSettingsAction,
} from "@/features/account/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type ProviderOption = "SYSTEM" | "GEMINI_BYOK" | "OLLAMA" | "OPENAI_COMPAT";

interface AiProviderSettingsCardProps {
  initialProvider: string;
  initialModel: string | null;
  initialBaseUrl: string | null;
  initialKeyHint: string | null;
}

const PROVIDER_CARDS: Array<{
  key: ProviderOption;
  title: string;
  subtitle: string;
  defaultModel: string;
  defaultUrl?: string;
}> = [
  {
    key: "SYSTEM",
    title: "LORN Yerleşik Motor",
    subtitle: "Sunucu varsayılanı (kurulum gerektirmez, çevrimdışı uyumlu)",
    defaultModel: "gemini-2.5-flash",
  },
  {
    key: "GEMINI_BYOK",
    title: "Google Gemini (Kendi Anahtarın)",
    subtitle: "Google AI Studio API anahtarınla günlük kota sınırı olmadan çalış",
    defaultModel: "gemini-2.5-flash",
  },
  {
    key: "OLLAMA",
    title: "Yerel Ollama (100% Çevrimdışı)",
    subtitle: "Bilgisayarındaki açık kaynak LLM (Llama 3.2, Qwen 2.5, Gemma 3)",
    defaultModel: "llama3.2",
    defaultUrl: "http://127.0.0.1:11434",
  },
  {
    key: "OPENAI_COMPAT",
    title: "OpenAI / Groq / OpenRouter / LM Studio",
    subtitle: "OpenAI uyumlu tüm bulut veya yerel /v1 uç noktaları",
    defaultModel: "gpt-4o-mini",
    defaultUrl: "https://api.openai.com/v1",
  },
];

export function AiProviderSettingsCard({
  initialProvider,
  initialModel,
  initialBaseUrl,
  initialKeyHint,
}: AiProviderSettingsCardProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [provider, setProvider] = React.useState<ProviderOption>(
    (["SYSTEM", "GEMINI_BYOK", "OLLAMA", "OPENAI_COMPAT"].includes(initialProvider)
      ? initialProvider
      : "SYSTEM") as ProviderOption,
  );
  const [model, setModel] = React.useState(initialModel ?? "");
  const [baseUrl, setBaseUrl] = React.useState(initialBaseUrl ?? "");
  const [apiKey, setApiKey] = React.useState("");
  const [keyHint, setKeyHint] = React.useState<string | null>(initialKeyHint);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<string | null>(null);

  const selectedMeta = PROVIDER_CARDS.find((p) => p.key === provider) ?? PROVIDER_CARDS[0]!;

  function handleSelectProvider(next: ProviderOption) {
    setProvider(next);
    setTestResult(null);
    const meta = PROVIDER_CARDS.find((p) => p.key === next);
    if (meta?.defaultUrl && !baseUrl) {
      setBaseUrl(meta.defaultUrl);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setTestResult(null);
    const res = await updateUserAiSettingsAction({
      provider,
      model,
      baseUrl,
      apiKey,
      clearSavedKey: false,
    });
    setSaving(false);

    if (!res.ok || !res.data) {
      notify(res.error ?? "AI ayarları kaydedilemedi.", "error");
      return;
    }
    setApiKey("");
    setKeyHint(res.data.aiKeyHint);
    notify("AI sağlayıcı ayarlarınız AES-256-GCM ile şifrelenerek kaydedildi.", "success");
    router.refresh();
  }

  async function handleClearKey() {
    setSaving(true);
    const res = await updateUserAiSettingsAction({
      provider: "SYSTEM",
      model: "",
      baseUrl: "",
      apiKey: "",
      clearSavedKey: true,
    });
    setSaving(false);
    if (res.ok) {
      setProvider("SYSTEM");
      setKeyHint(null);
      setApiKey("");
      notify("Kayıtlı API anahtarınız kasadan silindi.", "info");
      router.refresh();
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    const res = await verifyUserAiSettingsAction();
    setTesting(false);
    if (!res.ok || !res.data) {
      notify(res.error ?? "AI bağlantı testi başarısız.", "error");
      return;
    }
    setTestResult(res.data.message);
    notify(res.data.message, "success");
  }

  return (
    <Card className="p-6">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-bold text-ink">
              Yapay Zekâ Motoru Seçimi (BYOK & Yerel Ollama)
            </h2>
          </div>
          <Badge variant="accent">AES-256-GCM Şifreli Kasa</Badge>
        </div>

        <p className="text-xs text-ink-muted">
          Açık kaynak özgürlüğü: Kendi Google Gemini / OpenAI / Groq API anahtarınızı veya
          bilgisayarınızda çalışan yerel <strong>Ollama</strong> modelini bağlayarak günlük kota
          sınırı olmadan çalışabilirsiniz.
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {PROVIDER_CARDS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectProvider(item.key)}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                provider === item.key
                  ? "border-accent bg-accent-subtle text-ink"
                  : "border-line bg-surface text-ink-muted hover:bg-card hover:text-ink"
              }`}
            >
              <p className="text-sm font-bold text-ink">{item.title}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{item.subtitle}</p>
            </button>
          ))}
        </div>

        {provider !== "SYSTEM" ? (
          <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-muted">Model Adı</label>
              <Input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={`Örn. ${selectedMeta.defaultModel}`}
                aria-label="AI Model Adı"
              />
            </div>

            {provider === "OLLAMA" || provider === "OPENAI_COMPAT" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-muted">Servis URL Adresi</label>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={selectedMeta.defaultUrl}
                  aria-label="AI Servis URL"
                />
              </div>
            ) : null}

            {provider === "GEMINI_BYOK" || provider === "OPENAI_COMPAT" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <KeyRound className="h-3.5 w-3.5 text-accent" />
                    <span>API Anahtarı</span>
                  </label>
                  {keyHint ? (
                    <span className="font-mono text-[11px] text-status-easy">
                      Kayıtlı: {keyHint}
                    </span>
                  ) : null}
                </div>
                <Input
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    keyHint
                      ? "Değiştirmek için yeni anahtar girin (boş bırakırsanız mevcut korunur)"
                      : "AIzaSy... veya sk-..."
                  }
                  aria-label="API Anahtarı"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {testResult ? (
          <div className="flex items-center gap-2 rounded-xl border border-status-easy/40 bg-status-easy/15 px-3.5 py-2.5 text-xs font-semibold text-status-easy">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{testResult}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {keyHint ? (
              <Button type="button" variant="ghost" size="sm" onClick={handleClearKey}>
                Kayıtlı Anahtarı Temizle
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={testing || saving}
              onClick={handleTestConnection}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="h-4 w-4 text-accent" />
              )}
              Bağlantıyı Test Et
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? "Şifreleniyor..." : "AI Tercihini Uygula"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

