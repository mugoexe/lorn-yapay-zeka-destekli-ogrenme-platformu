"use client";
import type { TodayData } from "@/features/study/today";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { checkAction } from "@/features/study/actions";
export function Checks({ data }: { data: TodayData["checks"] }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  const next = data.list[0];
  if (!next && !data.opportunities && !message) return null;
  async function send(value: unknown) {
    setBusy(true);
    try {
      const result = await checkAction(value);
      setMessage(result.message);
      router.refresh();
    } catch {
      setMessage("Bağlantı kesildi. Sayfayı yenileyin.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-3xl border border-accent/40 bg-surface-elevated p-6">
      <h2 className="text-xl font-bold">48 saat sonra · Hatırlama kontrolü</h2>
      <p className="text-sm text-ink-muted">
        {data.opportunities} zamanı gelen · {data.attempted} deneme · {data.passed} yardımsız doğru
        · {data.expired} süresi dolan
      </p>
      {data.paired > 0 && (
        <p className="text-sm">
          Onaylı farklı sorularda yardımsız doğru · {data.pairedPassed} / {data.paired}
        </p>
      )}
      {message && (
        <p role="status" className="break-words rounded-xl bg-card p-3">
          {message}
        </p>
      )}
      {next &&
        (next.ready ? (
          <form
            className="space-y-3"
            key={next.id}
            onSubmit={(e) => {
              e.preventDefault();
              void send({
                type: "answer",
                answer: new FormData(e.currentTarget).get("answer"),
                id: next.id,
              });
            }}
          >
            <p className="text-sm text-accent">
              {next.title} · {next.paired ? "Onaylanan farklı soru" : "Ters yönlü alıştırma"}
            </p>
            <label className="block font-semibold">
              {next.question}
              <input
                className="mt-2 w-full rounded-xl border border-line bg-card p-3"
                name="answer"
                required
                maxLength={4000}
                autoComplete="off"
                placeholder={next.paired ? "Kısa yanıtını yaz" : "Karttaki ifadeyi yaz"}
              />
            </label>
            <p className="text-xs text-ink-muted">
              İlk yanıtın kaydedilir. İpucu alırsan yardımsız başarıya sayılmaz.
            </p>
            <button
              className="rounded-xl bg-accent px-4 py-2 font-bold text-ink-on"
              disabled={busy}
            >
              Yanıtı kontrol et
            </button>
            <button
              type="button"
              className="ml-3 underline"
              disabled={busy}
              onClick={() => send({ type: "hint", id: next.id })}
            >
              {next.hinted ? "İpucunu tekrar gör" : "İpucu al"}
            </button>
          </form>
        ) : (
          <p>
            Sonraki kontrol · {next.title} ·{" "}
            <time dateTime={next.date} suppressHydrationWarning>
              {new Date(next.date).toLocaleString("tr-TR")}
            </time>
          </p>
        ))}
    </section>
  );
}
