"use client";
import { passed, dueIndices } from "./mixed";
import { reviewTip } from "./feedback";
import { Practice } from "./practice-view";
import type { Command } from "./attempt";
import { attemptAction } from "./actions";
import type { Attempt } from "@/server/ai/schemas/studio";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import type { StudioFlashcardDeckOutput } from "@/server/ai/schemas/studio";
import { Evidence, type Proof } from "./evidence";
import { Button } from "@/components/ui/button";

export function AssessmentView({
  id,
  onSave,
  exam,
  proofs,
}: {
  id: string;
  onSave: (id: string, state: Attempt) => void;
  exam: NonNullable<StudioFlashcardDeckOutput["assessment"]>;
  proofs: Proof[];
}) {
  const { questions } = exam;
  const [state, store] = useState<Attempt | null>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [archived, archive] = useState(false);
  const [note, write] = useState(""),
    [notice, inform] = useState(""),
    [setId, link] = useState<string | null>(null);
  const [input, enter] = useState<string[]>([]);
  const [studying, study] = useState(false);
  const router = useRouter();
  const send = useCallback(
    async (command: Command, revision: number) => {
      wait(true);
      fail("");
      inform("");
      try {
        const result = await attemptAction({ id, revision, command });
        if (!result.ok) {
          fail(result.error);
          return;
        }
        if ("hint" in result.data && result.data.hint) {
          inform(result.data.hint);
          return;
        }
        enter([]);
        store(result.data.state);
        onSave(id, result.data.state);
        archive(result.data.archived);
        if (command.kind === "note") {
          write("");
          inform("Kişisel not sabitlendi.");
          router.refresh();
        }
        if (command.kind === "review") link(result.data.setId);
        if (["next", "restart", "wrong", "read", "due", "mixed"].includes(command.kind)) {
          write("");
          study(false);
          link(null);
        }
      } catch {
        fail("Kaydetme doğrulanamadı. Son durumu yükle.");
      } finally {
        wait(false);
      }
    },
    [id, router, onSave],
  );
  useEffect(() => {
    void send({ kind: "read" }, 0);
  }, [send]);
  if (error)
    return (
      <div role="alert" className="space-y-3 py-4">
        <p>{error}</p>
        <Button onClick={() => send({ kind: "read" }, 0)}>Son durumu yükle</Button>
      </div>
    );
  if (!state) return <p role="status">Deneme yükleniyor…</p>;
  const { order, position, answers, revision } = state;
  const i = order[position];
  const wrong = order.filter((j) => !passed(state, j, questions[j]!));
  if (archived)
    return (
      <section className="space-y-2 p-3">
        <h3 className="font-bold">Arşivdeki deneme</h3>
        <p>Seçim değişti. Devam etmek için önceki kaynakları seç veya yeni bir test oluştur.</p>
        <p>
          {Object.keys(answers).length + Object.keys(state.responses ?? {}).length} / {order.length}{" "}
          soru yanıtlandı.
        </p>
        {order.map(
          (j) =>
            (answers[j] !== undefined || state.responses?.[j]) && (
              <details key={j}>
                <summary>{state.tasks?.[j]?.prompt ?? questions[j]!.prompt}</summary>Seçimin ·{" "}
                {state.responses?.[j]?.input.join(", ") ?? questions[j]!.choices[answers[j]!]}
              </details>
            ),
        )}
      </section>
    );
  const history = Object.values(state.history ?? {});
  const due = dueIndices(state);
  const attempts = history.reduce((n, h) => n + h.delayed, 0);
  if (i === undefined)
    return (
      <section className="space-y-3 p-3" aria-live="polite">
        <h3 className="text-xl font-bold">
          Sonuç · {order.length - wrong.length} / {order.length} doğru
        </h3>
        {history.length > 0 && (
          <section className="rounded-xl border border-line p-3 text-sm space-y-2">
            <h4 className="font-semibold">Kavramlara göre gelişimin</h4>
            <p>
              İlk deneme {history.filter((h) => h.first === 1).length}/{history.length} · Gecikmeli
              tekrar{" "}
              {attempts
                ? history.reduce((n, h) => n + h.retained, 0) + "/" + attempts
                : "henüz yok"}
            </p>
            {history
              .filter((h) => h.first < 1 || h.last < 1 || h.tries > 1)
              .map((h, j) => (
                <div key={j} className="border-t border-line pt-2 break-words">
                  <b>{h.concept}</b> · {h.skill} · Son puan %{Math.round(100 * h.last)}
                  {h.due && <p>Tekrar zamanı · {new Date(h.due).toLocaleString("tr-TR")}</p>}
                  {h.repeated > 0 && (
                    <p>Aynı yanıtı yeniden soran alıştırma sayısı · {h.repeated}</p>
                  )}
                </div>
              ))}
            {due.length > 0 && (
              <Button disabled={busy} onClick={() => send({ kind: "due" }, revision)}>
                Bugünkü tekrarlar ({due.length})
              </Button>
            )}
          </section>
        )}
        {wrong.length > 0 && (
          <Button disabled={busy} onClick={() => send({ kind: "wrong" }, revision)}>
            Yanlışları tekrar çöz
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => send({ kind: "restart" }, revision)}
        >
          Tümünü yeniden çöz
        </Button>
      </section>
    );
  const q = questions[i]!,
    pick = answers[i],
    task = state.tasks?.[i],
    response = state.responses?.[i];
  const checked = !!response || pick !== undefined;
  const correct = passed(state, i, q);
  const proof = proofs[i];
  const solution = task?.answers.join(", ") ?? q.choices[q.answer]!;
  const tip =
    checked && !correct
      ? reviewTip(
          (task?.prompt ?? q.prompt) + " " + (proof?.excerpt ?? ""),
          solution,
          response?.input.join(" ") ?? q.choices[pick!]!,
        )
      : null;
  if (studying && tip && proof?.version)
    return (
      <Practice
        key={proof.chunkId}
        proof={proof}
        level="exam"
        quote={proof.excerpt}
        close={() => study(false)}
      />
    );
  return (
    <div className="space-y-3 py-3">
      <p className="text-xs text-ink-muted" role="status">
        {busy
          ? "Kaydediliyor…"
          : revision
            ? "İlerlemen kaydedildi."
            : "İlerlemen otomatik kaydedilir."}
      </p>
      {position === 0 && !checked && !state.version && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent-subtle p-3">
          <span className="text-sm">Kısa cevap, boşluk doldurma ve çoklu seçim</span>
          <Button size="sm" disabled={busy} onClick={() => send({ kind: "mixed" }, revision)}>
            Karma sınava geç
          </Button>
        </div>
      )}
      <p className="text-xs font-semibold text-accent">
        Soru {position + 1} / {order.length} · {task?.kind ?? q.kind} ·{" "}
        {{ easy: "Kolay", medium: "Orta", hard: "Zor" }[exam.difficulty]}
      </p>
      <progress
        aria-label="Sınav ilerlemesi"
        className="h-2 w-full"
        value={position + Number(checked)}
        max={order.length}
      />
      <h3 className="break-words text-lg font-bold">{task?.prompt ?? q.prompt}</h3>
      {!task && !checked && q.hint && (
        <details key={i} className="rounded-xl bg-studio-tile p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-accent">İpucunu göster</summary>
          {q.hint}
        </details>
      )}
      {task && !checked && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && input.length) void send({ kind: "respond", input }, revision);
          }}
        >
          {task.choices ? (
            task.choices.map((c) => (
              <label
                className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm"
                key={c}
              >
                <input
                  type="checkbox"
                  checked={input.includes(c)}
                  disabled={busy}
                  onChange={(e) =>
                    enter(e.target.checked ? [...input, c] : input.filter((x) => x !== c))
                  }
                />
                {c}
              </label>
            ))
          ) : (
            <input
              className="w-full rounded-xl border border-line bg-card p-3"
              maxLength={600}
              aria-label="Karma sınav yanıtı"
              placeholder="Yanıtını yaz"
              value={input[0] ?? ""}
              disabled={busy}
              onChange={(e) => enter([e.target.value])}
            />
          )}
          <Button type="submit" disabled={busy || !input.some((x) => x.trim())}>
            Yanıtı kontrol et
          </Button>
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
        </form>
      )}
      {!task &&
        q.choices.map((choice, j) => (
          <button
            key={j}
            type="button"
            className={
              "block w-full break-words rounded-xl border p-3 text-left text-sm " +
              (checked && j === q.answer
                ? "border-status-easy bg-status-easy/10"
                : pick === j
                  ? "border-status-repeat bg-status-repeat/10"
                  : "border-line hover:border-accent")
            }
            disabled={busy || checked}
            onClick={() => send({ kind: "pick", choice: j }, revision)}
          >
            <strong>{String.fromCharCode(65 + j)} · </strong>
            {choice}
            {checked && j === q.answer ? " ✓ Doğru seçenek" : pick === j ? " · Seçimin" : ""}
          </button>
        ))}
      {checked && (
        <div className="space-y-2" aria-live="polite">
          <strong>{correct ? "Doğru" : "Doğru yanıt · " + solution}</strong>
          {response ? (
            <p className="text-sm break-words">
              Yanıtın · {response.input.join(", ")} · Puan %{Math.round(response.score * 100)}
            </p>
          ) : (
            !correct && <p className="text-sm">{q.feedback[pick!]}</p>
          )}
          {tip && task?.example && (
            <p className="text-sm">Kaynaktan ek açıklama · {task.example}</p>
          )}
          {tip && (
            <div className="space-y-2 rounded-xl bg-accent-subtle p-3 text-sm">
              <b>Tekrar konusu · {tip.category}</b>
              <p>{tip.tip}</p>
              {proof?.version && (
                <Button disabled={busy} onClick={() => study(true)}>
                  Bu yanlışla çalış
                </Button>
              )}
            </div>
          )}
          {proofs[i] && <Evidence proof={proofs[i]} />}
          {!task && (
            <details>
              <summary className="cursor-pointer text-sm font-bold text-accent">
                Diğer seçeneklerin gerekçeleri
              </summary>
              {q.feedback.map((why, j) =>
                j === q.answer ? null : (
                  <p key={j} className="my-2 text-sm">
                    <b>{q.choices[j]}</b> · {why}
                  </p>
                ),
              )}
            </details>
          )}
          {!correct &&
            (setId ? (
              <Link
                className="block text-sm font-semibold text-accent"
                href={"/sets/" + setId + "/study"}
              >
                Tekrar planına eklendi · Kartı çalış →
              </Link>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => send({ kind: "review" }, revision)}
              >
                Yanlışımı tekrar planına ekle
              </Button>
            ))}
          <details className="rounded-xl border border-line p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Kişisel not ekle</summary>
            <label className="my-2 block">
              Kendi açıklamam
              <textarea
                className="mt-1 w-full rounded-lg border border-line bg-card p-2"
                maxLength={1000}
                value={note}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <Button
              size="sm"
              disabled={busy || !note.trim()}
              onClick={() => send({ kind: "note", text: note }, revision)}
            >
              Notu sabitle
            </Button>
            <p role="status">{notice}</p>
          </details>
          <Button disabled={busy} onClick={() => send({ kind: "next" }, revision)}>
            {position === order.length - 1 ? "Sonucu gör" : "Sonraki soru"}
          </Button>
        </div>
      )}
    </div>
  );
}
