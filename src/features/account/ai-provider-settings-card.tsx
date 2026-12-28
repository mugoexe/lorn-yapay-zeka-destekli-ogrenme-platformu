"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Cpu,
  HardDriveDownload,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Save,
} from "lucide-react";
import {
  discoverLocalOllamaModelsAction,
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

interface DiscoveredOllamaModel {
  name: string;
  sizeGb: string;
  parameterSize: string;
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
    subtitle: "Sunucu varsayılanı (kurulu yerel model veya çevrimdışı motor)",
    defaultModel: "qwen2.5:3b",
  },
  {
    key: "OLLAMA",
    title: "Yerel Ollama (100% Çevrimdışı)",
    subtitle: "Bilgisayarınızdaki ekran kartında çalışan açık kaynak LLM (Qwen 2.5, Llama 3.2)",
    defaultModel: "qwen2.5:3b",
    defaultUrl: "",
  },
  {
    key: "GEMINI_BYOK",
    title: "Google Gemini (Kendi Anahtarın)",
    subtitle: "Google AI Studio API anahtarınla günlük kota sınırı olmadan çalış",
    defaultModel: "gemini-2.5-flash",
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

  const [scanningOllama, setScanningOllama] = React.useState(false);
  const [ollamaReachable, setOllamaReachable] = React.useState<boolean | null>(null);
  const [ollamaModels, setOllamaModels] = React.useState<DiscoveredOllamaModel[]>([]);

  const selectedMeta = PROVIDER_CARDS.find((p) => p.key === provider) ?? PROVIDER_CARDS[0]!;

  const [testError, setTestError] = React.useState("");
  const [scanError, setScanError] = React.useState("");
  const [manualUrl, setManualUrl] = React.useState(false);
  const [saved, setSaved] = React.useState({
    provider: initialProvider,
    model: initialModel,
    baseUrl: initialBaseUrl,
  });
  const scanId = React.useRef(0);
  const initialScan = React.useRef({ provider, model, baseUrl });
  const busy = testing || saving;
  const canReuseKey =
    keyHint &&
    provider === saved.provider &&
    (provider !== "OPENAI_COMPAT" || baseUrl.trim().replace(/\/+$/, "") === saved.baseUrl);
  function clearResult() {
    setTestResult(null);
    setTestError("");
  }
  const invalidateScan = React.useCallback(() => {
    scanId.current++;
  }, []);
  function stopScan() {
    invalidateScan();
    setScanningOllama(false);
    setScanError("");
    setOllamaReachable(null);
    setOllamaModels([]);
  }
  const scanLocalOllama = React.useCallback(
    async (url: string, automatic: boolean, requested: string) => {
      const id = ++scanId.current;
      setScanningOllama(true);
      setScanError("");
      setOllamaReachable(null);
      setOllamaModels([]);
      setTestResult(null);
      setTestError("");
      try {
        const res = await discoverLocalOllamaModelsAction(url, automatic, requested);
        if (id !== scanId.current) return;
        if (!res.ok || !res.data) {
          setScanError(res.error || "Tarama tamamlanamadı.");
          return;
        }
        const result = res.data;
        setOllamaReachable(result.reachable);
        setOllamaModels(result.models);
        if (automatic || !url.trim()) setBaseUrl(result.baseUrl);
        const suggested =
          result.models.find((m) => m.name === "qwen2.5:3b") ??
          result.models.find((m) => !/embed/i.test(m.name));
        setModel((prev) => prev || suggested?.name || "qwen2.5:3b");
      } catch {
        if (id === scanId.current) setScanError("Tarama tamamlanamadı. Tekrar deneyin.");
      } finally {
        if (id === scanId.current) setScanningOllama(false);
      }
    },
    [],
  );
  React.useEffect(() => {
    const current = initialScan.current;
    if (current.provider === "OLLAMA") void scanLocalOllama(current.baseUrl, true, current.model);
    return invalidateScan;
  }, [scanLocalOllama, invalidateScan]);

  function handleSelectProvider(next: ProviderOption) {
    if (provider === next) return;
    stopScan();
    clearResult();
    setApiKey("");
    setManualUrl(false);
    const meta = PROVIDER_CARDS.find((item) => item.key === next)!;
    const nextUrl = (next === saved.provider ? saved.baseUrl : null) ?? meta.defaultUrl ?? "";
    const nextModel =
      (next === saved.provider ? saved.model : null) ??
      (next === "SYSTEM" || next === "OLLAMA" ? "" : meta.defaultModel);
    setProvider(next);
    setBaseUrl(nextUrl);
    setModel(nextModel);
    if (next === "OLLAMA") void scanLocalOllama(nextUrl, true, nextModel);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (busy || scanningOllama) return;
    setSaving(true);
    clearResult();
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
    setSaved({
      provider: res.data.aiProviderPref,
      baseUrl: res.data.aiBaseUrl,
      model: res.data.aiModelPref,
    });
    setBaseUrl(res.data.aiBaseUrl ?? "");
    notify("Yapay zekâ tercihiniz kaydedildi.", "success");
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
      stopScan();
      clearResult();
      setBaseUrl("");
      setModel("");
      setSaved({ provider: "SYSTEM", model: null, baseUrl: null });
      setProvider("SYSTEM");
      setKeyHint(null);
      setApiKey("");
      notify("Kayıtlı API anahtarınız kasadan silindi.", "info");
      router.refresh();
    }
  }

  async function handleTestConnection() {
    if (busy || scanningOllama) return;
    setTesting(true);
    clearResult();
    try {
      const res = await verifyUserAiSettingsAction({ provider, model, baseUrl, apiKey });
      if (!res.ok || !res.data?.ok) {
        setTestError(res.error || "Bağlantı doğrulanamadı.");
        return;
      }
      setTestResult(res.data.message);
    } catch {
      setTestError("LORN sunucusuna ulaşılamadı. Tekrar deneyin.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <Card className="p-6">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-accent" />
            <h2 className="text-lg font-bold text-ink">
              Yapay Zekâ Motoru Seçimi (Yerel Ollama & BYOK)
            </h2>
          </div>
          <Badge variant="accent">AES-256-GCM Şifreli Kasa</Badge>
        </div>

        <p className="text-xs text-ink-muted">
          Bilgisayarınızda çalışan yerel <strong>Ollama</strong> modelini veya kendi Google Gemini /
          OpenAI / Groq API anahtarınızı bağlayarak Not Defteri özetlerini ve 8 Studio aracını
          gerçek büyük dil modelleriyle çalıştırabilirsiniz.
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {PROVIDER_CARDS.map((item) => (
            <button
              key={item.key}
              disabled={busy}
              aria-pressed={provider === item.key}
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
                disabled={busy || scanningOllama}
                onChange={(e) => {
                  clearResult();
                  setModel(e.target.value);
                }}
                placeholder={`Örn. ${selectedMeta.defaultModel}`}
                aria-label="AI Model Adı"
              />
            </div>

            {provider === "OLLAMA" || provider === "OPENAI_COMPAT" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-muted">Servis URL Adresi</label>
                <Input
                  value={baseUrl}
                  disabled={busy}
                  onChange={(e) => {
                    stopScan();
                    clearResult();
                    setBaseUrl(e.target.value);
                    setManualUrl(Boolean(e.target.value.trim()));
                  }}
                  placeholder={provider === "OLLAMA" ? "Otomatik algıla" : selectedMeta.defaultUrl}
                  aria-label="AI Servis URL"
                />
              </div>
            ) : null}

            {provider === "OLLAMA" ? (
              <div className="space-y-2 rounded-xl border border-line bg-card p-3.5 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink">
                    <HardDriveDownload className="h-4 w-4 text-status-easy" />
                    <span>Bilgisayarınızdaki Kurulu Yerel Modeller</span>
                    {ollamaReachable === true ? (
                      <Badge variant="success">Ollama Aktif ({ollamaModels.length} model)</Badge>
                    ) : ollamaReachable === false ? (
                      <Badge variant="default">Servis Bekleniyor</Badge>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={busy || scanningOllama}
                    onClick={() => void scanLocalOllama(baseUrl, !manualUrl, model)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-card-hover"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${scanningOllama ? "animate-spin" : ""}`} />
                    <span>Yerel Modelleri Tara</span>
                  </button>
                </div>

                {ollamaModels.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ollamaModels.map((m) => {
                      const active = model.trim() === m.name;
                      return (
                        <button
                          key={m.name}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            clearResult();
                            setModel(m.name);
                          }}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                            active
                              ? "border-accent bg-accent text-ink-on"
                              : "border-line bg-surface text-ink hover:border-accent"
                          }`}
                        >
                          <span>{m.name}</span>
                          <span className="text-[10px] opacity-80">
                            {m.parameterSize ? `${m.parameterSize} • ` : ""}
                            {m.sizeGb}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">
                    {scanningOllama
                      ? "Ollama modelleri aranıyor…"
                      : scanError ||
                        (ollamaReachable === false
                          ? "Ollama servisine ulaşılamadı. Adresi kontrol edin veya URL alanını boşaltıp yeniden tarayın."
                          : ollamaReachable === true
                            ? "Ollama çalışıyor ancak kurulu model bulunamadı."
                            : "Adresi kontrol etmek için yerel modelleri tarayın.")}
                  </p>
                )}
              </div>
            ) : null}

            {provider === "GEMINI_BYOK" || provider === "OPENAI_COMPAT" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <KeyRound className="h-3.5 w-3.5 text-accent" />
                    <span>API Anahtarı</span>
                  </label>
                  {canReuseKey ? (
                    <span className="font-mono text-[11px] text-status-easy">
                      Kayıtlı: {keyHint}
                    </span>
                  ) : null}
                </div>
                <Input
                  type="password"
                  autoComplete="off"
                  value={apiKey}
                  disabled={busy}
                  onChange={(e) => {
                    clearResult();
                    setApiKey(e.target.value);
                  }}
                  placeholder={
                    keyHint && canReuseKey
                      ? "Değiştirmek için yeni anahtar girin (boş bırakırsanız mevcut korunur)"
                      : "AIzaSy... veya sk-..."
                  }
                  aria-label="API Anahtarı"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <p className="text-xs text-ink-muted">
          Bağlantı testi formdaki değerleri kullanır. Tercihleriniz yalnızca uyguladığınızda
          kaydedilir.
        </p>
        {testError && (
          <div
            role="alert"
            className="rounded-xl border border-status-repeat/40 p-3 text-xs text-status-repeat"
          >
            {testError}
          </div>
        )}
        {testResult ? (
          <div className="flex items-center gap-2 rounded-xl border border-status-easy/40 bg-status-easy/15 px-3.5 py-2.5 text-xs font-semibold text-status-easy">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span role="status" className="break-all">
              {testResult}
            </span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {keyHint ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy || scanningOllama}
                onClick={handleClearKey}
              >
                Kayıtlı Anahtarı Temizle
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy || scanningOllama}
              onClick={handleTestConnection}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="h-4 w-4 text-accent" />
              )}
              Bağlantıyı Test Et
            </Button>
            <Button type="submit" variant="primary" disabled={busy || scanningOllama}>
              <Save className="h-4 w-4" />
              {saving ? "Şifreleniyor..." : "AI Tercihini Uygula"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
