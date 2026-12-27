"use client";
import { useState } from "react";
import type { PracticeView } from "./practice";
import type { Proof } from "./evidence";
const primary = "rounded-xl bg-accent px-4 py-2 font-bold text-ink-on disabled:opacity-50";
export function Practice({
  proof,
  level,
  quote,
  close,
}: {
  proof: Proof;
  level: string;
  quote: string;
  close: () => void;
}) {
  const [data, set] = useState<PracticeView>();
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [reading, read] = useState(true);
  const [answers, choose] = useState<string[]>([]);
  const [retry, changeRetry] = useState("");
  const [aliases, editAliases] = useState("");
  const [saved, showSaved] = useState(false);
  async function send(command: string) {
    showSaved(false);
    wait(true);
    warn("");
    try {
      const response = await fetch("/api/coach/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunkId: proof.chunkId,
          version: proof.version,
          quote,
          level,
          command,
          revision: data?.revision ?? 0,
          answers: command === "answer" ? answers : command === "check" ? [retry] : undefined,
          aliases:
            command === "rubric"
              ? aliases
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        warn(result.error);
        return;
      }
      set(result);
      if (command === "start" || command === "rubric")
        editAliases(result.rubric?.aliases.join("\n") ?? "");
      if (command === "rubric") showSaved(true);
      if (command !== "check") changeRetry("");
      if (command !== "answer") choose([]);
      if (command === "next" || command === "restart") read(false);
    } catch {
      warn("Bağlantı kesildi. Oturumu tekrar aç.");
    } finally {
      wait(false);
    }
  }
  const task = data?.task;
  const score = data?.scores[data.index];
  return (
    <section className="space-y-3 text-sm">
      <button type="button" onClick={close} className="font-semibold text-accent">
        ← Alıntıya dön
      </button>
      {!data && (
        <>
          <h3 className="text-lg font-bold">Kısa çalışma oturumu</h3>
          <p>
            Seçili alıntıyı çalış, üç soruyu cevapla ve kendi tekrar kartını oluştur. İlerlemen
            hesabında saklanır.
          </p>
          <button disabled={busy} className={primary} onClick={() => send("start")}>
            Başla veya devam et
          </button>
        </>
      )}
      {data && (
        <>
          <p className="text-xs text-ink-muted">
            {proof.sourceTitle} · s. {proof.pageNumber} ·{" "}
            {{ basic: "Temel", advanced: "İleri", exam: "Sınav" }[data.level]}
          </p>
          {data.rubric && (
            <details className="rounded-xl border border-line p-3">
              <summary className="cursor-pointer font-bold text-accent">
                Eğitmen yanıt anahtarı
              </summary>
              <p className="my-2">Kısa cevap · {data.rubric.answer}</p>
              <label>
                Her satıra bir eşdeğer cevap yaz. Değişiklik bu kaynak sürümündeki yeni yanıtlara
                uygulanır.
                <textarea
                  aria-label="Eşdeğer cevaplar"
                  className="mt-2 w-full rounded-xl border border-line bg-card p-2"
                  rows={3}
                  value={aliases}
                  onChange={(e) => {
                    editAliases(e.target.value);
                    showSaved(false);
                  }}
                />
              </label>
              <button className={primary} disabled={busy} onClick={() => send("rubric")}>
                Anahtarı kaydet
              </button>
              {data.rubric.history.length > 0 && (
                <details className="mt-3">
                  <summary>Düzeltme geçmişi ({data.rubric.history.length})</summary>
                  {data.rubric.history
                    .slice()
                    .reverse()
                    .map((h, i) => (
                      <p key={i} className="my-1 text-xs">
                        {new Date(h.at).toLocaleString("tr-TR")} · {h.previous.join(", ") || "—"} →{" "}
                        {h.next.join(", ") || "—"}
                      </p>
                    ))}
                </details>
              )}
              {saved && <p role="status">Yanıt anahtarı kaydedildi.</p>}
            </details>
          )}
          {task && reading && score === undefined ? (
            <div className="space-y-3">
              <h3 className="text-lg font-bold">{data.title}</h3>
              {data.related && <p>Önceki yanlışınla bağlantılı bir kavramı tekrar ediyorsun.</p>}
              <p className="rounded-xl bg-accent-subtle p-3 leading-relaxed">{data.definition}</p>
              {data.example && (
                <p>
                  <b>Dersten ek bilgi · </b>
                  {data.example}
                </p>
              )}
              <p>
                {data.level === "advanced"
                  ? "Bu açıklamanın geçerli olmadığı bir durum düşün."
                  : data.level === "basic"
                    ? "Anahtar sözcükleri sesli tekrar et."
                    : "Kaynağı kapatmadan önce açıklamayı kendi sözlerinle özetle."}
              </p>
              <button className={primary} onClick={() => read(false)}>
                Sorulara geç
              </button>
            </div>
          ) : task ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy) void send(score === undefined ? "answer" : "next");
              }}
            >
              <p className="font-semibold text-accent">
                {task.kind} · {data.index + 1} / {data.total}
              </p>
              <p className="font-semibold">{task.prompt}</p>
              {task.choices ? (
                task.choices.map((c) => (
                  <label
                    key={c}
                    className="flex min-h-10 items-center gap-3 rounded-xl border border-line p-2"
                  >
                    <input
                      type="checkbox"
                      disabled={score !== undefined || busy}
                      checked={answers.includes(c)}
                      onChange={(e) =>
                        choose(e.target.checked ? [...answers, c] : answers.filter((a) => a !== c))
                      }
                    />
                    {c}
                  </label>
                ))
              ) : score === undefined ? (
                <input
                  className="w-full rounded-xl border border-line bg-card p-3"
                  aria-label="Çalışma yanıtı"
                  required
                  maxLength={300}
                  value={answers[0] ?? ""}
                  onChange={(e) => choose([e.target.value])}
                />
              ) : null}
              {data.hint && <p role="status">{data.hint}</p>}
              {score !== undefined && (
                <div className="space-y-2 rounded-xl bg-card p-3" role="status">
                  <b>
                    {score === 1
                      ? "Doğru"
                      : score > 0
                        ? "Kısmen doğru"
                        : "Bir kez daha gözden geçir"}
                  </b>
                  <p>Doğru yanıt · {task.solution}</p>
                  <p>{data.definition}</p>
                  {data.feedback && data.follow && (
                    <div className="space-y-2 rounded-xl border border-accent/30 bg-accent-subtle p-3">
                      <b>Tekrar konusu · {data.feedback.category}</b>
                      <p>{data.feedback.tip}</p>
                      <b className="block">Yeni durum</b>
                      <p>{data.follow.prompt}</p>
                      {data.follow.correct === undefined ? (
                        <>
                          <input
                            className="w-full rounded-xl border border-line bg-card p-2"
                            aria-label="Yeni durum yanıtı"
                            maxLength={300}
                            value={retry}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (!busy && retry.trim()) void send("check");
                              }
                            }}
                            onChange={(e) => changeRetry(e.target.value)}
                          />
                          <button
                            disabled={busy || !retry.trim()}
                            type="button"
                            className={primary}
                            onClick={() => send("check")}
                          >
                            Yeni yanıtı kontrol et
                          </button>
                        </>
                      ) : (
                        <p>
                          {data.follow.correct
                            ? "Yeni durumu doğru çözdün."
                            : "Kaynağa geri dön. Beklenen yanıt · " + data.follow.answer}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              <button
                className={primary}
                disabled={busy || (score === undefined && !answers.some((a) => a.trim()))}
              >
                {score === undefined
                  ? "Kontrol et"
                  : data.index + 1 === data.total
                    ? "Sonucu gör"
                    : "Sıradaki soru"}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <h3 className="text-lg font-bold">Çalışma tamamlandı</h3>
              <p>
                {data.scores.filter((v) => v === 1).length} tam doğru ·{" "}
                {data.scores.filter((v) => v > 0 && v < 1).length} kısmen doğru
              </p>
              <div className="rounded-xl border border-line bg-card p-3">
                <b>{data.title}</b>
                <p>{data.definition}</p>
              </div>
              {data.setId ? (
                <a className="block font-bold text-accent" href={"/sets/" + data.setId + "/study"}>
                  Tekrar kartına git ↗
                </a>
              ) : (
                <button className={primary} disabled={busy} onClick={() => send("card")}>
                  Tekrar kartı oluştur
                </button>
              )}
              <button
                className="block font-semibold text-accent"
                disabled={busy}
                onClick={() => send("restart")}
              >
                Zorlandıklarımdan başla
              </button>
            </div>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
