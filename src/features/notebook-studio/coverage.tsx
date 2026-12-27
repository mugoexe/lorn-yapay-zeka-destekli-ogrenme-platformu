import { useState } from "react";
import { Evidence, type Proof } from "./evidence";
export type Selection = { id: string; title: string }[];
export function Coverage({
  sources,
  proofs,
  compact = false,
  exam = false,
}: {
  sources: Selection;
  proofs: Proof[];
  compact?: boolean;
  exam?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const used = new Set(proofs.map((p) => p.sourceId));
  const absent = sources.filter((s) => !used.has(s.id));
  const active = proofs.filter((p) => sources.some((s) => s.id === p.sourceId));
  const stale = active.length !== proofs.length;
  if (!sources.length)
    return proofs.length ? (
      <p className="my-2 text-sm text-status-repeat">
        Eski çıktı · Bağlı kaynaklar artık seçili değil.
      </p>
    ) : null;
  return (
    <details
      onToggle={(e) => setExpanded(e.currentTarget.open)}
      className="my-3 rounded-xl border border-line bg-surface p-3 text-sm"
    >
      <summary className="cursor-pointer font-semibold text-accent">
        Kaynak kapsamı · {sources.length - absent.length}/{sources.length} seçili belge{" "}
        {stale ? " · Seçim değişti" : ""}
      </summary>
      <p className="my-2 text-xs text-ink-muted">
        Sayılar, şu an seçili belgelerden doğrulanmış atıf taşıyanları gösterir. Belgenin tamamının
        işlendiği anlamına gelmez.
      </p>
      {absent.length > 0 && (
        <p className="my-2 text-sm">
          Atıf bulunmayanlar · {absent.map((s) => s.title).join(", ")}. Kaynak veya seçim değişmiş,
          çıktı sınırı aşılmış ya da uygun bir alıntı doğrulanamamış olabilir. Bu belgeleri ayrı
          seçerek yeniden dene.
        </p>
      )}
      {sources
        .filter((s) => used.has(s.id))
        .map((s) => (
          <div key={s.id} className="my-1 break-words">
            <b>{s.title}</b> ·{" "}
            {new Set(active.filter((p) => p.sourceId === s.id).map((p) => p.pageNumber)).size} sayfa
          </div>
        ))}
      {expanded &&
        !compact &&
        !exam &&
        active.map((p, i) => (
          <details className="border-t border-line py-2" key={i}>
            <summary className="cursor-pointer break-words text-accent">
              {i + 1}. {p.label ?? p.sourceTitle} · s.{p.pageNumber}
            </summary>
            <Evidence proof={p} />
          </details>
        ))}
      {exam && <p className="mt-2">Her sorunun kaynağı, yanıtını verdikten sonra açılır.</p>}
    </details>
  );
}
