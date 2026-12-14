import { Trophy } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { LeaderboardEntry } from "@/features/games/service";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function LeaderboardCard({ entries }: { entries: readonly LeaderboardEntry[] }) {
  return (
    <Card className="space-y-3 bg-surface-elevated p-5">
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 text-status-warn" />
        <h3 className="text-base font-extrabold text-ink">{tr.games.leaderboardTitle}</h3>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-ink-muted">Henüz bu modda kayıtlı rekor bulunmuyor. İlk rekoru sen kır!</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-2 py-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="w-6 text-xs font-extrabold tabular-nums text-accent">
                  #{entry.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{entry.userName}</p>
                  {entry.setTitle ? (
                    <p className="truncate text-[11px] text-ink-muted">{entry.setTitle}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <Badge variant="accent">{entry.score} puan</Badge>
                <span className="text-xs text-ink-muted">
                  {(entry.durationMs / 1000).toFixed(1)} sn
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

