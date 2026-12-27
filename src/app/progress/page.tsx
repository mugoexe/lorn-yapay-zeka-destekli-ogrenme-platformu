import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  BookOpenCheck,
  CalendarCheck,
  ChartNoAxesCombined,
  Flag,
  Layers,
  LockKeyhole,
  Trophy,
  Zap,
} from "lucide-react";
import { getOptionalActor } from "@/server/auth/guards";
import { progressFor } from "@/features/progress/service";
import { practicePath } from "@/features/progress/service-client";
import { Coach } from "@/features/progress/coach";

const icons = [Flag, Zap, CalendarCheck, Layers];
const panel = "min-w-0 rounded-3xl border border-line bg-surface-elevated p-5 sm:p-6";
export default async function ProgressPage() {
  const actor = await getOptionalActor();
  if (!actor) redirect("/login");
  const data = await progressFor(actor);
  const { week, xp, level, badges, remaining, topics, latest } = data;
  const focus =
    topics[0] ?? (latest && { ...latest, weak: 0, seen: 0, accuracy: null, questions: 0 });
  const max = Math.max(10, ...week.map((d) => d.count));
  const sum = week.reduce((s, d) => s + d.count, 0);
  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-20">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Gelişimim</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Kart tekrarların, test sonuçların ve sıradaki çalışma planın.
          </p>
        </div>
        <Link
          href="/library"
          className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold hover:bg-card-hover"
        >
          Kütüphaneye dön
        </Link>
      </header>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#17285a] via-[#32439a] to-[#514ccb] p-6 text-white sm:p-8">
            <svg
              viewBox="0 0 240 200"
              aria-hidden="true"
              className="absolute -right-6 -top-4 -z-10 h-52 opacity-30"
              fill="none"
              stroke="#a4d3ff"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="120"
                  cy="100"
                  rx="106"
                  ry="44"
                  transform={`rotate(${i * 15} 120 100)`}
                />
              ))}
            </svg>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-[#adffe8]">
                  <Zap size={17} fill="currentColor" />
                  {xp} XP
                </p>
                <h2 className="mt-2 text-4xl font-black tracking-tight">Seviye {level}</h2>
                <p className="mt-2 text-sm text-blue-100">
                  {data.reviews} tekrar · Her tekrar 5 XP
                </p>
              </div>
              <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full border border-white/30 bg-white/10 shadow-xl backdrop-blur-sm">
                <Trophy size={40} strokeWidth={1.6} className="text-[#ffe4a8]" />
              </div>
            </div>
            <div
              className="mt-6 h-2 overflow-hidden rounded-full bg-black/20"
              role="progressbar"
              aria-label="Seviye ilerlemesi"
              aria-valuenow={xp % 100}
            >
              <div
                className="h-full rounded-full bg-[#84f2cc]"
                style={{ width: (xp % 100) + "%" }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs font-medium text-blue-100">
              <span>Sonraki seviyeye {remaining} XP</span>
              <span>{xp % 100} / 100</span>
            </div>
          </section>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <ChartNoAxesCombined className="text-accent" size={20} />
                Son 7 gün
              </h2>
              <p className="text-sm font-semibold">{sum} tekrar</p>
            </div>
            <div className="mt-6 grid grid-cols-7 gap-2">
              {week.map((d, i) => (
                <div key={d.day} title={d.day} className="flex flex-col items-center gap-2">
                  <span className="text-xs font-bold tabular-nums">{d.count}</span>
                  <div className="flex h-24 w-full max-w-10 items-end overflow-hidden rounded-lg bg-card">
                    <div
                      className={`w-full rounded-lg ${i === 6 ? "bg-status-easy" : "bg-accent"}`}
                      style={{ height: d.count ? Math.max(3, (100 * d.count) / max) + "%" : 0 }}
                    />
                  </div>
                  <span className="text-xs text-ink-muted">{i === 6 ? "Bugün" : d.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-ink-muted">
              Günlük hedef 10 tekrar · Günler UTC’ye göre hesaplanır.
            </p>
          </section>
          <section className={panel}>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <BookOpenCheck size={20} className="text-accent" />
              Konu analizi
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              En çok zorlandığın setler üstte. Son kart puanlarındaki zorluk oranıyla son 30 gündeki
              yanlış ve boş cevap oranından yüksek olanı sıralamayı belirler.
            </p>
            {!topics.length ? (
              <p className="mt-5 rounded-xl bg-card p-4 text-sm">
                Bir kartı değerlendir veya bir test bitir. İlk sonuçların burada görünecek.
              </p>
            ) : (
              <div className="mt-4 max-h-96 divide-y divide-line overflow-y-auto">
                {topics.map((t) => (
                  <Link
                    key={t.id}
                    href={practicePath(t)}
                    className="grid items-center gap-3 rounded-xl px-2 py-4 hover:bg-card sm:grid-cols-[minmax(0,1fr)_7rem_8rem_1.25rem]"
                  >
                    <h3 className="break-words font-bold">{t.title}</h3>
                    <div className="text-sm">
                      <p>{t.seen ? `${t.weak} / ${t.seen} zor kart` : "Kart puanı yok"}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-status-warn"
                          style={{ width: t.seen ? (100 * t.weak) / t.seen + "%" : 0 }}
                        />
                      </div>
                    </div>
                    <span className="text-sm text-ink-muted">
                      {t.accuracy === null
                        ? "Test sonucu yok"
                        : `%${t.accuracy} doğru · ${t.questions} soru`}
                    </span>
                    <ArrowUpRight size={18} className="text-accent" />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
        <div className="grid min-w-0 gap-5">
          <Coach key={focus?.id} topic={focus} />
          <section className={panel}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Award size={20} className="text-accent" />
                Rozetlerim
              </h2>
              <span className="text-sm text-ink-muted">
                {badges.filter((b) => b.current >= b.goal).length} / 4
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {badges.map((b, i) => {
                const Icon = icons[i]!;
                const won = b.current >= b.goal;
                return (
                  <div
                    key={b.title}
                    className={`rounded-2xl border p-3 ${won ? "border-status-easy/40 bg-status-easy/10" : "border-line bg-surface"}`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon size={21} className={won ? "text-status-easy" : "text-ink-muted"} />
                      {won ? (
                        <span className="text-[10px] font-bold text-status-easy">Açıldı</span>
                      ) : (
                        <LockKeyhole size={13} aria-label="Kilitli" className="text-ink-muted" />
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-bold">{b.title}</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      {Math.min(b.current, b.goal)} / {b.goal} {b.unit}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
