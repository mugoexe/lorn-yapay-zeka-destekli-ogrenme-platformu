"use client";
import { Evidence } from "@/features/notebook-studio/evidence";
import { Checks } from "./checks";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { Clock3, ArrowRight, NotebookPen, CheckCircle2 } from "lucide-react";
import { rateStudyCardAction } from "@/features/study/actions";
import type { TodayData } from "@/features/study/today";

const panel = "rounded-3xl border border-line bg-surface-elevated p-5 sm:p-7";
const button =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition hover:brightness-110 disabled:opacity-60";
const kinds: Record<string, string> = {
  WRITTEN: "Yazılı",
  MATCHING: "Eşleştirme",
  MULTIPLE_CHOICE: "Çoktan seçmeli",
  TRUE_FALSE: "Doğru / yanlış",
};

export function Today({ data, user }: { data: TodayData; user: string }) {
  const [minutes, setMinutes] = useState(15);
  const [queue, setQueue] = useState<TodayData["queue"] | null>(null);
  const [resume, setResume] = useState<string[]>([]);
  const [flipped, flip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<{ eventId: string; cardId: string; rating: number } | null>(null);
  const [completed, setCompleted] = useState(0);
  const key = "lorn-v3:today:" + user;
  const plan = data.queue.slice(0, Math.floor((minutes * 60) / 45));
  const current = queue?.[0];
  const { mistakes } = data;
  useEffect(() => {
    try {
      const ids: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      if (Array.isArray(ids)) setResume(ids.filter((id) => data.queue.some((c) => c.id === id)));
    } catch {
      /* Storage may be disabled. */
    }
  }, [key, data.queue]);
  function save(items: TodayData["queue"]) {
    setQueue(items);
    const ids = items.map((c) => c.id);
    setResume(ids);
    try {
      if (ids.length) sessionStorage.setItem(key, JSON.stringify(ids));
      else sessionStorage.removeItem(key);
    } catch {
      /* The current round still works in memory. */
    }
  }
  async function rate(rating: number) {
    if (!current || busy) return;
    setBusy(true);
    setError("");
    request.current ??= { eventId: crypto.randomUUID(), cardId: current.id, rating };
    try {
      const response = await rateStudyCardAction(request.current);
      if (!response.ok) {
        setError(response.error ?? "Kayıt yapılamadı.");
        return;
      }
      request.current = null;
      setCompleted((n) => n + 1);
      flip(false);
      save(queue!.slice(1));
    } catch {
      setError("Bağlantı kesildi. Kaydı yeniden deneyin.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-accent">LORN V3</p>
          <h1 className="text-3xl font-extrabold">Bugün</h1>
        </div>
        <Link className="text-sm font-semibold text-accent" href="/progress">
          Gelişimimi gör →
        </Link>
      </header>
      {!queue && <Checks data={data.checks} />}
      {!queue ? (
        <section className="rounded-3xl bg-gradient-to-br from-[#102641] via-[#203d6f] to-[#3b438d] p-6 text-white sm:p-9">
          <div className="flex items-center gap-2 text-sm text-blue-100">
            <Clock3 size={18} /> Günlük çalışma planı
          </div>
          <h2 className="mt-4 text-3xl font-bold">
            {plan.length ? plan.length + " kartlık tur" : "Bugünkü planın boş"}
          </h2>
          {plan.length ? (
            <>
              <p className="mt-2 text-blue-100">
                {new Set(plan.map((c) => c.setId)).size} set ·{" "}
                {plan.filter((c) => c.reason.includes("Yanlış")).length} yanlış defterinden ·{" "}
                {plan.filter((c) => c.reason === "Yeni kart").length} yeni kart
              </p>
              <div className="my-6 flex flex-wrap gap-2">
                {[5, 15, 30].map((m) => (
                  <button
                    key={m}
                    aria-pressed={minutes === m}
                    className={
                      button + (m === minutes ? " bg-white text-blue-950" : " bg-white/10")
                    }
                    onClick={() => setMinutes(m)}
                  >
                    {m} dk
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                {resume.length > 0 && (
                  <button
                    className={button + " bg-white text-blue-950"}
                    onClick={() =>
                      save(resume.flatMap((id) => data.queue.filter((c) => c.id === id)))
                    }
                  >
                    Devam et · {resume.length} kart
                  </button>
                )}
                <button
                  onClick={() => save(plan)}
                  className={button + " bg-[#adf1d6] text-[#112d34]"}
                >
                  {resume.length ? "Yeni tur" : "Tura başla"}
                  <ArrowRight size={18} />
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="my-4 text-blue-100">
                Yeni kart ekle veya bir test çöz. Yanlışların burada çalışabileceğin kartlara
                dönüşür.
              </p>
              <Link href="/library" className={button + " bg-white text-blue-950"}>
                Kütüphaneye git
              </Link>
            </>
          )}
        </section>
      ) : current ? (
        <section className={panel}>
          <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-muted">
            <span>
              {current.studySet.title} · {current.reason}
            </span>
            <span>{queue.length} kart kaldı</span>
          </div>
          <div aria-live="polite" className="my-10 break-words text-center">
            <h2 className="text-2xl font-bold">{current.term}</h2>
            {flipped && <p className="mt-5 whitespace-pre-wrap text-lg">{current.definition}</p>}
            {flipped && current.evidence && <Evidence proof={current.evidence} />}
          </div>
          {error ? (
            <div role="alert">
              {error}{" "}
              <button
                disabled={busy}
                className={button}
                onClick={() => rate(request.current!.rating)}
              >
                Tekrar dene
              </button>
            </div>
          ) : flipped ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {["Tekrar", "Zor", "İyi", "Kolay"].map((label, i) => (
                <button
                  className={button + " border border-line hover:bg-card-hover"}
                  disabled={busy}
                  key={label}
                  onClick={() => rate(i)}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <button className={button + " w-full bg-accent text-white"} onClick={() => flip(true)}>
              Cevabı göster
            </button>
          )}
        </section>
      ) : (
        <section className={panel}>
          <CheckCircle2 className="text-accent" />
          <h2 className="my-3 text-2xl font-bold">Tur tamamlandı</h2>
          <p>{completed} kartın tekrar zamanı güncellendi.</p>
          <Link href="/progress" className="text-accent">
            Gelişimimi incele →
          </Link>
        </section>
      )}
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <NotebookPen size={21} /> Yanlış defteri · {mistakes.length}
        </h2>
        <p className="my-3 text-sm text-ink-muted">
          Boş sorular eklenmez. Aynı türde doğru yanıt verdiğinde kayıt kontrol bekler. Kart puanı
          test sonucunu değiştirmez.
        </p>
        {!mistakes.length && <p className="py-4 font-semibold">Henüz kayıt yok.</p>}
        {mistakes.map((m) => (
          <details className="border-t border-line py-4" key={m.card.id + m.kind}>
            <summary className="cursor-pointer break-words font-bold">
              {m.card.term}{" "}
              <span className="text-sm font-normal text-ink-muted">
                {" "}
                ·{" "}
                {m.status === "PENDING"
                  ? "Kontrol bekliyor"
                  : m.reason === "UNKNOWN"
                    ? "Bilmiyorum"
                    : "Yanlış"}{" "}
                · {m.misses} kez
              </span>
            </summary>
            <p className="my-3 break-words">{m.card.definition}</p>
            {m.card.evidence && <Evidence proof={m.card.evidence} />}
            <p className="mb-3 text-sm text-ink-muted">
              {m.card.studySet.title} · {kinds[m.kind]}
            </p>
            <Link className="font-semibold text-accent" href={"/sets/" + m.card.setId + "/test"}>
              Seti yeniden çöz →
            </Link>
          </details>
        ))}
      </section>
    </main>
  );
}
