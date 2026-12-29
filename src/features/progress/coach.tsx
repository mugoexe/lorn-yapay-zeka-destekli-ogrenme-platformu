"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles, Timer } from "lucide-react";
import { coachPlan } from "./actions";
import { practicePath, type Topic } from "./service-client";

export function Coach({ topic }: { topic: Topic | null }) {
  const [minutes, choose] = useState(15);
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof coachPlan>>>();
  const [loading, setLoading] = useState(false);
  async function generate() {
    setLoading(true);
    try {
      const result = await coachPlan(minutes);
      setPlan(
        result.id && result.id !== topic?.id
          ? { error: "Önerilen set değişti. Sayfayı yenileyin." }
          : result,
      );
    } catch {
      setPlan({ error: "Plan alınamadı. Bağlantıyı kontrol edip tekrar deneyin." });
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="rounded-3xl border border-accent/30 bg-gradient-to-br from-accent/10 to-surface-elevated p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Sparkles className="text-accent" size={20} />
        Öğrenme koçu
      </h2>
      {topic ? (
        <>
          <h3 className="mt-5 break-words text-xl font-bold">{topic.title}</h3>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {topic.weak
              ? `Bu sette ${topic.weak} karta “Zor” veya “Tekrar Et” dedin. Önce bu kartları çalış.`
              : topic.accuracy !== null && topic.accuracy < 70
                ? `Son 30 günde test başarın %${topic.accuracy}. Öğren modunda kavramları yeniden dene.`
                : "Tanıma bakmadan kartı açıklamayı dene. Sonra yanıtını karşılaştır."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Çalışma süresi">
            <Timer size={17} className="text-ink-muted" />
            {[5, 15, 30].map((n) => (
              <button
                key={n}
                disabled={loading}
                aria-pressed={minutes === n}
                onClick={() => {
                  choose(n);
                  setPlan(undefined);
                }}
                className={`rounded-xl border px-3 py-2 text-sm font-semibold ${minutes === n ? "border-accent bg-accent text-ink-on" : "border-line bg-card"}`}
              >
                {n} dk
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {plan?.error && <p className="mt-3 text-sm">{plan.error}</p>}
            {plan?.steps && (
              <div className="mt-4 text-sm">
                <p className="text-xs font-semibold text-ink-muted">{plan.source}</p>
                <ol className="mt-2 list-decimal space-y-2 pl-5 leading-6">
                  {plan.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          {!plan?.steps && (
            <>
              <button
                onClick={generate}
                disabled={loading}
                className="mt-4 w-full rounded-xl border border-accent/50 bg-surface-elevated px-3 py-3 text-sm font-semibold hover:bg-card"
              >
                {loading ? "Plan hazırlanıyor…" : "Bana plan hazırla"}
              </button>
              <p className="mt-2 text-xs leading-5 text-ink-muted">
                Bağlı model varsa yalnızca süre ve performans sayıları paylaşılır. Aksi halde plan
                yerel olarak hazırlanır.
              </p>
            </>
          )}
        </>
      ) : (
        <p className="mt-5 text-sm text-ink-muted">
          İlk setini oluştur. Çalıştıkça öneriler son değerlendirmelerine göre şekillenecek.
        </p>
      )}
      <Link
        href={topic ? practicePath(topic) : "/sets/new"}
        className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-ink-on hover:bg-accent-hover"
      >
        {!topic ? "İlk setini oluştur" : topic.weak ? "Zor kartları çalış" : "Çalışmaya başla"}
        <ArrowUpRight size={17} />
      </Link>
    </section>
  );
}
