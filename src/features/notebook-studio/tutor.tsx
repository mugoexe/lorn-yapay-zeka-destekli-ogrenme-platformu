"use client";
import { useEffect, useRef, useState } from "react";
import { Practice } from "./practice-view";
import { Evidence, type Proof } from "./evidence";
export function Tutor({ proof }: { proof: Proof }) {
  const [studying, study] = useState(false);
  const selectedLine = proof.claim
    ?.replace(/\[\d+\]/g, "")
    .replace(/\*\*/g, "")
    .trim();
  const [quote, setQuote] = useState(
      selectedLine && selectedLine.length >= 12 && proof.excerpt.includes(selectedLine)
        ? selectedLine
        : proof.excerpt,
    ),
    [busy, wait] = useState(false),
    [reply, show] = useState("");
  const [level, choose] = useState("auto"),
    [answer, key] = useState(""),
    [guess, write] = useState(""),
    [feedback, grade] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  async function ask(mode: string) {
    const controller = new AbortController();
    active.current = controller;
    wait(true);
    show("");
    key("");
    write("");
    grade("");
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunkId: proof.chunkId,
          version: proof.version,
          quote,
          mode,
          level,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!controller.signal.aborted) {
        show(data.error ?? data.label + " · " + data.text);
        key(data.answer ?? "");
      }
    } catch {
      if (!controller.signal.aborted) show("Öğretmene ulaşılamadı.");
    } finally {
      if (controller === active.current) wait(false);
    }
  }
  if (studying)
    return <Practice proof={proof} quote={quote} level={level} close={() => study(false)} />;
  return (
    <section className="space-y-2 text-sm">
      {!answer && <Evidence proof={proof} />}
      {answer && (
        <button
          className="font-semibold text-accent"
          onClick={() => {
            key("");
            show("");
          }}
        >
          Alıntıya dön
        </button>
      )}
      {!answer && (
        <button
          type="button"
          disabled={busy || quote.trim().length < 5}
          className="w-full rounded-xl bg-accent px-4 py-3 font-bold text-ink-on"
          onClick={() => study(true)}
        >
          Bu alıntıyla çalış · 3 soru
        </button>
      )}
      <h3 className="font-bold">Kişisel öğretmen</h3>
      <p>
        Gönderilecek alıntıyı seç. Bağlı model varsa seçili metin, çalışma biçimi ve zorlanma
        bilgisi paylaşılır.
      </p>
      <label className="block">
        Çalışma düzeyi
        <select
          className="mt-1 w-full rounded-lg border border-line bg-card p-2"
          disabled={busy}
          value={level}
          onChange={(e) => {
            choose(e.target.value);
            show("");
            key("");
          }}
        >
          <option value="auto">Otomatik · Yanlışlarıma göre</option>
          <option value="basic">Temel</option>
          <option value="exam">Sınav</option>
          <option value="advanced">İleri</option>
        </select>
      </label>
      <textarea
        hidden={!!answer}
        aria-label="Öğretmene gönderilecek alıntı"
        className="w-full rounded-lg border border-line bg-card p-2"
        rows={3}
        defaultValue={
          selectedLine && selectedLine.length >= 12 && proof.excerpt.includes(selectedLine)
            ? selectedLine
            : proof.excerpt
        }
        readOnly
        onSelect={(e) => {
          const t = e.currentTarget;
          setQuote(t.value.slice(t.selectionStart, t.selectionEnd) || t.value);
        }}
      />
      <p className="text-xs text-ink-muted">{quote.length} karakter seçili</p>
      <div className="flex flex-wrap gap-2">
        {busy ? (
          <button
            onClick={() => {
              active.current?.abort();
              wait(false);
            }}
          >
            İptal et
          </button>
        ) : (
          Object.entries({ hint: "İpucu ver", example: "Örnekle çalış", quiz: "Bana sor" }).map(
            ([key, title]) => (
              <button
                disabled={quote.trim().length < 5}
                className="rounded-lg border border-line px-3 py-2 text-accent"
                key={key}
                onClick={() => ask(key)}
              >
                {title}
              </button>
            ),
          )
        )}
      </div>
      <p role="status">{busy ? "Hazırlanıyor…" : reply}</p>
      {answer && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const correct =
              guess.trim().toLocaleLowerCase("tr").replace(",", ".") ===
              answer.toLocaleLowerCase("tr").replace(",", ".");
            grade(
              correct
                ? "Doğru! Şimdi bağlantıyı kendi sözlerinle açıkla."
                : "Tekrar dene. İlk karakter " + answer[0] + ", uzunluk " + answer.length + ".",
            );
            choose(correct ? "advanced" : "basic");
          }}
        >
          <input
            aria-label="Boşluğun yanıtı"
            className="w-full rounded-lg border border-line bg-card p-2"
            value={guess}
            onChange={(e) => write(e.target.value)}
            required
          />
          <button className="text-accent font-semibold">Kontrol et</button>
          <button
            type="button"
            className="ml-4 text-ink-muted"
            onClick={() => grade("Kaynakta geçen ifade · " + answer)}
          >
            Yanıtı göster
          </button>
          <p role="status">{feedback}</p>
        </form>
      )}
    </section>
  );
}
