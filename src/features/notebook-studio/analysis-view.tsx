"use client";
import { useRef, useState } from "react";
import { ChartColumn, Columns2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { NotebookSourceMeta } from "./service";
import type { analyzeNotebook, PdfChart } from "./analysis";
type Result = Awaited<ReturnType<typeof analyzeNotebook>>;
const field = "w-full min-w-0 rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink";
const box = "rounded-xl border border-line bg-canvas p-4 space-y-2 break-words";
function Page({ href, page }: { href: string | null; page: number }) {
  return href ? (
    <a className="font-semibold text-accent" target="_blank" rel="noreferrer" href={href}>
      PDF · Sayfa {page} ↗
    </a>
  ) : (
    <span className="text-ink-muted">Sayfa {page}</span>
  );
}
function Chart({ values, labels, unit }: { values: number[]; labels: string[]; unit: string }) {
  const high = Math.max(1, ...values.map(Math.abs));
  return (
    <div className="max-h-64 space-y-2 overflow-y-auto py-2">
      {values.map((v, i) => (
        <div key={i} className="grid grid-cols-[25%_1fr_auto] items-center gap-3 text-xs">
          <span>{labels[i]}</span>
          <div className="rounded bg-studio-tile">
            <div
              className={"h-3 rounded " + (v < 0 ? "bg-rose-400" : "bg-accent")}
              style={{ width: (100 * Math.abs(v)) / high + "%" }}
            />
          </div>
          <b>
            {v.toLocaleString("tr-TR")}
            {unit}
          </b>
        </div>
      ))}
    </div>
  );
}
function MeasuredChart({ graph: g }: { graph: PdfChart }) {
  const pie = g.kind === "pie";
  const line = g.kind === "line";
  const labels = g.points.map((p, i) => p.label ?? "Dilim " + (i + 1));
  const values = g.points.map((p) => p.value);
  const high = Math.max(...values),
    low = Math.min(...values);
  const [min, max] = g.axis ?? [0, 100];
  let angle = 0;
  const slices = g.points
    .map((p) => {
      const start = angle;
      angle += p.value;
      return p.color + " " + start + "% " + angle + "%";
    })
    .join(",");
  const path = values.map((v, i) => [
    12 + (276 * i) / (values.length - 1),
    112 - (100 * (v - min)) / (max - min),
  ]);
  return (
    <section className={box}>
      <h3 className="font-bold text-accent">
        {pie ? "Pasta grafiği" : line ? "Çizgi grafiği" : "Sütun grafiği"}
      </h3>
      <p className="text-xs text-ink-muted">
        {pie
          ? "Renkli dilimlerin açılarına göre yaklaşık paylar"
          : g.exact
            ? "Değer etiketleri eksenle doğrulandı."
            : "Eksen üzerinden hesaplanan yaklaşık değerler"}
      </p>
      {g.axis && (
        <p>
          Eksen · {min} – {max}
          {g.unit} · {g.ticks} işaret
        </p>
      )}
      {pie ? (
        <div
          aria-hidden="true"
          className="mx-auto h-36 w-36 rounded-full"
          style={{ background: "conic-gradient(" + slices + ")" }}
        />
      ) : line ? (
        <svg
          aria-label="Ölçülen çizgi"
          role="img"
          viewBox="0 0 300 124"
          className="mx-auto max-h-44 w-full text-accent"
        >
          <polyline
            points={path.map((pair) => pair.join(",")).join(" ")}
            stroke="currentColor"
            strokeWidth="2.5"
            fill="none"
          />
          {path.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4" fill="currentColor" />
          ))}
        </svg>
      ) : (
        <Chart values={values} labels={labels} unit={g.unit} />
      )}
      {(pie || line) && (
        <ul>
          {g.points.map((p, i) => (
            <li className="flex items-center gap-2 border-b border-line py-1" key={i}>
              {p.color && <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />}
              {labels[i]}
              <b className="ml-auto">
                {p.exact ? "" : "≈ "}
                {p.value.toLocaleString("tr")}
                {g.unit}
              </b>
            </li>
          ))}
        </ul>
      )}
      <p>
        En yüksek · {labels[values.indexOf(high)]} ({high}
        {g.unit})
      </p>
      {!pie && (
        <p>
          En düşük · {labels[values.indexOf(low)]} ({low}
          {g.unit})
        </p>
      )}
      {line && (
        <p>
          İlk noktadan son noktaya değişim · {Number((values.at(-1)! - values[0]!).toFixed(3))}
          {g.unit ? " yüzde puan" : ""}
        </p>
      )}
      <p className="text-xs text-ink-muted">Sonucu PDF’deki grafikle karşılaştırın.</p>
    </section>
  );
}
function Results({ data }: { data: Result }) {
  if (data.kind === "compare")
    return (
      <div className="space-y-3">
        <div className={box}>
          {data.diffs.map((d) => (
            <p key={d} className="font-semibold text-accent">
              {d}
            </p>
          ))}
          <strong>
            {data.sources.length > 2 ? "En az iki kaynakta geçen terimler" : "Ortak terimler"}
          </strong>
          <p>{data.common.join(" · ") || "Ortak terim bulunamadı."}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.sources.map((s, i) => (
            <article className={box} key={i}>
              <h3 className="font-bold text-accent">{s.title}</h3>
              {s.excerpt ? (
                <>
                  <blockquote>{s.excerpt}</blockquote>
                  <Page {...s} />
                  <p className="text-xs text-ink-muted">Bu metne özgü sözcükler</p>
                  <p>{s.unique.join(" · ") || "—"}</p>
                  {s.numbers.length > 0 && <p>Alıntıdaki sayılar · {s.numbers.join(", ")}</p>}
                </>
              ) : (
                <p>Bu konuda eşleşme yok.</p>
              )}
              {s.limited && <p>İlk 500 parça incelendi.</p>}
            </article>
          ))}
        </div>
        <p className="text-xs text-ink-muted">
          Sayıları karşılaştırırken birimleri ve dönemleri kontrol edin. Farklı sözcükler tek başına
          çelişki göstermez.
        </p>
      </div>
    );
  const t = data.table;
  return (
    <div className="space-y-3">
      <p>
        {data.title} · <Page {...data} />
      </p>
      {data.graph && <MeasuredChart graph={data.graph} />}
      {data.graphError && (
        <p role="alert">
          Grafik çözümleme aracı çalışmadı. Python ve OpenCV kurulumunu kontrol edin.
        </p>
      )}
      {!data.graph && !t && !data.columns.length && (
        <p className={box}>
          Okunabilir bir tablo veya desteklenen grafik bulunamadı. Başlık satırı ve en az iki veri
          satırı olan bir tablo deneyin.
        </p>
      )}
      {t && (
        <>
          <div className="max-h-52 overflow-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {t.labels.map((v, i) => (
                    <th className="px-3 py-2" key={i}>
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <tr key={i} className="border-t border-line">
                    {r.map((c, j) => (
                      <td className="px-3 py-2" key={j}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {t.rows.length === 101 && <p>İlk 101 satır gösteriliyor.</p>}
          {t.metrics.map((m, i) => (
            <section key={i} className={box}>
              <strong>{m.label}</strong>
              <Chart values={m.values} labels={t.rows.map((r) => r[0]!)} unit={m.unit} />
              <p>
                En düşük · {m.lowest} ({m.min}
                {m.unit})
              </p>
              <p>
                En yüksek · {m.highest} ({m.max}
                {m.unit})
              </p>
              <p>
                İlk satırdan son satıra değişim · {m.delta > 0 ? "+" : ""}
                {m.delta}
                {m.unit === "%" ? " yüzde puan" : " " + m.unit}
              </p>
            </section>
          ))}
        </>
      )}
      {data.columns.length > 0 && (
        <section className={box}>
          <strong>Sütunların göreli yüksekliği</strong>
          <Chart
            values={data.columns}
            labels={data.columns.map((_, i) => i + 1 + ". sütun")}
            unit="%"
          />
          <p>
            Soldan sağa yaklaşık yükseklikler. En uzun sütun %100 kabul edilir. Gerçek sayısal
            değerler için grafiğin eksenini kontrol edin.
          </p>
        </section>
      )}
    </div>
  );
}
export function AnalysisView({
  notebookId,
  sources,
}: {
  notebookId: string;
  sources: NotebookSourceMeta[];
}) {
  const selected = sources.filter((s) => s.isSelected);
  const [mode, setMode] = useState<"compare" | "data" | null>(null),
    [left, choose] = useState(""),
    [right, other] = useState(""),
    [data, show] = useState<Result | null>(null),
    [busy, wait] = useState(false),
    [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const source = selected.find((s) => s.id === left);
  function open(next: typeof mode) {
    request.current?.abort();
    wait(false);
    choose(selected[0]?.id ?? "");
    other(selected[1]?.id ?? "");
    setError("");
    show(null);
    setMode(next);
  }
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={!selected.length}
        onClick={() => open("compare")}
      >
        <Columns2 className="w-4" />
        Karşılaştır
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={!selected.length}
        onClick={() => open("data")}
      >
        <ChartColumn className="w-4" />
        Tablo ve grafik
      </Button>
      <Dialog
        open={!!mode}
        onOpenChange={(v) => {
          if (!v) open(null);
        }}
        title={mode === "compare" ? "Kaynakları karşılaştır" : "Tablo ve grafik analizi"}
        className="max-w-3xl"
      >
        {mode === "compare" && selected.length < 2 ? (
          <p>Sol panelden en az iki kaynak seçin.</p>
        ) : (
          <form
            className="space-y-4 text-sm"
            onChange={() => {
              show(null);
              setError("");
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              const details = Object.fromEntries(new FormData(e.currentTarget));
              const task = new AbortController();
              request.current = task;
              wait(true);
              setError("");
              show(null);
              try {
                const res = await fetch("/api/notebooks/analysis", {
                  method: "POST",
                  signal: task.signal,
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    notebookId,
                    left,
                    ...(mode === "compare"
                      ? {
                          right,
                          topic: details.topic,
                          others: details.all
                            ? selected.map((s) => s.id).filter((id) => id !== left && id !== right)
                            : [],
                        }
                      : { page: Number(details.page) }),
                  }),
                });
                const payload = await res.json();
                if (task.signal.aborted) return;
                if (res.ok) show(payload);
                else setError(payload.error);
              } catch {
                if (!task.signal.aborted) setError("Analiz servisine ulaşılamadı.");
              } finally {
                if (!task.signal.aborted) wait(false);
              }
            }}
          >
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
              <label>
                Kaynak
                <select
                  className={field}
                  value={left}
                  onChange={(e) => {
                    choose(e.target.value);
                    if (e.target.value === right) other(left);
                  }}
                >
                  {selected.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              {mode === "compare" ? (
                <>
                  <label>
                    İkinci kaynak
                    <select className={field} value={right} onChange={(e) => other(e.target.value)}>
                      {selected
                        .filter((s) => s.id !== left)
                        .map((s) => (
                          <option value={s.id} key={s.id}>
                            {s.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  {selected.length > 2 && selected.length <= 12 && (
                    <label className="text-sm sm:col-span-2">
                      <input type="checkbox" name="all" className="accent-accent" /> Seçili{" "}
                      {selected.length} kaynağın tümünü karşılaştır
                    </label>
                  )}
                  <input
                    name="topic"
                    className={field + " sm:col-span-2"}
                    maxLength={100}
                    aria-label="Karşılaştırma konusu"
                    placeholder="İsteğe bağlı konu veya ölçüt"
                  />
                </>
              ) : (
                <>
                  <label>
                    Sayfa
                    <input
                      name="page"
                      key={left}
                      type="number"
                      className={field}
                      min={1}
                      defaultValue={1}
                      max={source?.pageCount}
                    />
                  </label>
                  <p className="sm:col-span-2 text-xs text-ink-muted">
                    Başlıklı tablolar, dikey sütunlar, tek renkli çizgi serileri ve renkli pasta
                    grafikleri desteklenir. Eksen için en az üç doğrusal değer gerekir.
                  </p>
                </>
              )}
            </fieldset>
            <Button type="submit" disabled={busy || !source}>
              {busy ? "İnceleniyor…" : "Analiz et"}
            </Button>
            {error && <p role="alert">{error}</p>}
            {data && <Results data={data} />}
          </form>
        )}
      </Dialog>
    </>
  );
}
