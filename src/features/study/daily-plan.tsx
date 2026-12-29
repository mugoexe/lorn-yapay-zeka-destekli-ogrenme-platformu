import Link from "next/link";
import { ArrowRight, Check, Target, ChartNoAxesCombined } from "lucide-react";
import type { StudyDashboardStats } from "./service";

export function DailyPlan({ stats }: { stats: StudyDashboardStats }) {
  const { nextSet, reviewsToday } = stats;
  const goal = 10;
  const done = reviewsToday >= goal;
  const progress = Math.min(reviewsToday / goal, 1);
  const href = nextSet ? `/sets/${nextSet.id}/study${nextSet.due ? "?due=1" : ""}` : "/sets/new";
  return (
    <section
      aria-label="Günlük çalışma planı"
      className="flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-card px-5 py-6 text-ink sm:px-7"
    >
      <div
        className="relative grid h-20 w-20 sm:h-24 sm:w-24 place-items-center"
        aria-label={`Bugün ${reviewsToday} tekrar, hedef ${goal}`}
      >
        <svg
          className="absolute inset-0 -rotate-90"
          viewBox="0 0 100 100"
          fill="none"
          strokeWidth="7"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="45" className="stroke-line" />
          <circle
            cx="50"
            cy="50"
            r="45"
            className="stroke-accent"
            strokeLinecap={progress ? "round" : "butt"}
            pathLength={100}
            strokeDasharray={`${progress * 100} 100`}
          />
        </svg>
        <div className="text-center">
          <strong className="text-2xl tabular-nums">{reviewsToday}</strong>
          <span className="text-xs text-ink-muted"> / {goal}</span>
          <p className="text-xs text-ink-muted">tekrar</p>
        </div>
      </div>
      <div className="min-w-0 flex-1 basis-36">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-accent">
          {done ? <Check size={16} /> : <Target size={16} />} Günlük hedef
        </p>
        <h2 className="my-1 text-lg font-bold tracking-tight sm:text-2xl">
          {done
            ? "Hedefine ulaştın!"
            : reviewsToday
              ? `Son ${goal - reviewsToday} tekrar`
              : "Bugün 10 tekrar yap"}
        </h2>
        <p className="line-clamp-2 break-words text-sm text-ink-muted">
          {nextSet ? nextSet.title : "İlk çalışma setini oluştur."}
        </p>
      </div>
      <div className="grid w-full gap-1 sm:w-auto">
        <Link
          href={href}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-ink-on transition hover:bg-accent-hover sm:w-auto"
        >
          {nextSet ? (nextSet.due ? "Tekrarları başlat" : "Kartlara çalış") : "Set oluştur"}
          <ArrowRight size={17} />
        </Link>
        <Link
          className="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-accent hover:bg-accent-subtle"
          href="/progress"
        >
          <ChartNoAxesCombined size={16} />
          Gelişimim ve koç
        </Link>
      </div>
    </section>
  );
}
