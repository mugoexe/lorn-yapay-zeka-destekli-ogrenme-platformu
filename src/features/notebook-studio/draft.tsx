"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StudioArtifactItem } from "./studio-service";
import type { StudioFlashcardDeckOutput } from "@/server/ai/schemas/studio";
import { approveDeckAction } from "./actions";
import { Evidence } from "./evidence";
export function Draft({ item }: { item: StudioArtifactItem }) {
  const { cards } = item.payload as StudioFlashcardDeckOutput;
  const [selected, select] = useState(cards.map((_, i) => i));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pairs, setPairs] = useState<Record<number, { question: string; expected: string }>>({});
  const router = useRouter();
  async function confirm() {
    setBusy(true);
    try {
      const result = await approveDeckAction(
        item.id,
        selected,
        selected.flatMap((i) => {
          const p = pairs[i];
          return p && (p.question || p.expected) ? [{ index: i, ...p }] : [];
        }),
      );
      if (result.data) {
        router.push("/sets/" + result.data + (item.artifactType === "TEST" ? "/test" : "/study"));
        return;
      }
      setError(result.error ?? "Kaydedilemedi.");
    } catch {
      setError("Bağlantıyı kontrol edin.");
    }
    setBusy(false);
  }
  return (
    <div className="space-y-3">
      <h3 className="font-bold">Kaynaklı taslak · {selected.length} kart seçili</h3>
      {cards.map((c, i) => (
        <div key={i}>
          <label className="flex items-center gap-3 font-bold">
            <input
              type="checkbox"
              checked={selected.includes(i)}
              disabled={busy}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...selected, i].sort((a, b) => a - b)
                    : selected.filter((j) => j !== i),
                )
              }
            />
            {c.term}
          </label>
          {c.hint && c.hint !== c.sourceRef && (
            <p className="my-2 rounded-lg bg-accent-subtle px-3 py-2 text-xs leading-relaxed">
              <strong>İpucu · </strong>
              {c.hint}
            </p>
          )}
          {item.proofs?.[i] && <Evidence proof={item.proofs[i]} />}
          <details className="mb-5 text-sm">
            <summary className="cursor-pointer font-semibold text-accent">
              48 saat sonrası için farklı soru ekle
            </summary>
            <p className="my-2 text-ink-muted">
              Aynı kazanımı ölçen bir soru ve tek doğru yanıt yaz. Boş bırakırsan kart ters yönde
              sorulur.
            </p>
            {(["question", "expected"] as const).map((field) => (
              <input
                key={field}
                disabled={busy}
                maxLength={500}
                className="mb-2 w-full rounded-xl border border-line bg-card p-3"
                placeholder={field === "question" ? "Yeni kontrol sorusu" : "Beklenen kısa yanıt"}
                value={pairs[i]?.[field] ?? ""}
                onChange={(e) =>
                  setPairs({
                    ...pairs,
                    [i]: {
                      ...(pairs[i] ?? { question: "", expected: "" }),
                      [field]: e.target.value,
                    },
                  })
                }
              />
            ))}
          </details>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      <button
        className="w-full rounded-xl bg-accent p-3 font-bold text-ink-on disabled:opacity-50"
        disabled={!selected.length || busy}
        onClick={confirm}
      >
        {busy ? "Kaydediliyor…" : "Seçilenleri onayla ve başla"}
      </button>
    </div>
  );
}
