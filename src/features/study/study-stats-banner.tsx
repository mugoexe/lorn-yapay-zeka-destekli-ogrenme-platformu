import { DailyPlan } from "./daily-plan";
import { CalendarDays, Clock, Flame, Layers } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { StudyDashboardStats } from "@/features/study/service";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-surface border-line/60",
  1: "bg-accent/30 border-accent/40",
  2: "bg-accent/60 border-accent/70",
  3: "bg-accent border-accent",
  4: "bg-status-easy border-status-easy",
};

export function StudyStatsBanner({ stats }: { stats: StudyDashboardStats }) {
  const items = [
    {
      label: tr.study.statsBannerDue,
      value: `${stats.dueTodayCount}`,
      icon: Clock,
      accent: "text-status-warn",
    },
    {
      label: tr.study.statsBannerStreak,
      value: `${stats.dailyStreak} gün`,
      icon: Flame,
      accent: "text-status-easy",
    },
    {
      label: tr.study.statsBannerTotal,
      value: `${stats.reviewedTotalCount}`,
      icon: Layers,
      accent: "text-accent",
    },
  ];

  const totalTracked = Math.max(
    1,
    stats.mastery.learningCount + stats.mastery.youngCount + stats.mastery.matureCount,
  );
  const learningPct = Math.round((stats.mastery.learningCount / totalTracked) * 100);
  const youngPct = Math.round((stats.mastery.youngCount / totalTracked) * 100);
  const maturePct = Math.max(0, 100 - learningPct - youngPct);

  // 84 günü 12 haftalık (her sütun 7 gün) matrise ayır
  const weeks: Array<typeof stats.heatmapDays> = [];
  for (let i = 0; i < stats.heatmapDays.length; i += 7) {
    weeks.push(stats.heatmapDays.slice(i, i + 7));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <DailyPlan stats={stats} />
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.label}
              className="flex flex-col items-start gap-2 bg-surface-elevated p-3 sm:flex-row sm:items-center sm:gap-3.5 sm:p-4"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card">
                <Icon className={`h-5 w-5 ${item.accent}`} />
              </div>
              <div>
                <p className="text-lg font-extrabold tabular-nums text-ink">{item.value}</p>
                <p className="text-xs text-ink-muted">{item.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="bg-surface-elevated p-4 sm:p-5">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-accent" />
                <p className="text-xs font-extrabold uppercase tracking-wider text-ink">
                  Son 12 Haftalık Çalışma Isı Haritası
                </p>
              </div>
              <Badge variant="default">{stats.activeDaysLast12Weeks} aktif gün</Badge>
            </div>

            <div
              role="img"
              aria-label="Son 12 haftalık çalışma etkinlik ısı haritası"
              className="grid grid-cols-12 gap-1.5 pb-1"
            >
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1">
                  {week.map((day) => (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.count} çalışma etkinliği`}
                      className={`h-3 w-full rounded-[3px] border ${LEVEL_CLASSES[day.level]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-line pt-3 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold uppercase tracking-wider text-ink">
                SM-2 Bellek Ustalık Dağılımı
              </span>
              <span className="tabular-nums text-ink-muted">{stats.reviewedTotalCount} kart</span>
            </div>

            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface">
              {stats.reviewedTotalCount > 0 ? (
                <>
                  <div
                    style={{ width: `${learningPct}%` }}
                    className="bg-status-warn transition-all"
                  />
                  <div style={{ width: `${youngPct}%` }} className="bg-accent transition-all" />
                  <div
                    style={{ width: `${maturePct}%` }}
                    className="bg-status-easy transition-all"
                  />
                </>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-between gap-2 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-status-warn" />
                Öğreniliyor ({stats.mastery.learningCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                Genç ({stats.mastery.youngCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-status-easy" />
                Kalıcı ({stats.mastery.matureCount})
              </span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
