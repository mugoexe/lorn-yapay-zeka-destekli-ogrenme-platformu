import { Clock, Flame, Layers } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { StudyDashboardStats } from "@/features/study/service";
import { Card } from "@/components/ui/card";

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

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="flex items-center gap-3.5 bg-surface-elevated p-4">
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
  );
}

