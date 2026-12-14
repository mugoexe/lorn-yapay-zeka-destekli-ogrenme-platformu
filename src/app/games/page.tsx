import Link from "next/link";
import { Award, Flame, Gamepad2, Grid2x2, Rocket } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { getOptionalActor } from "@/server/auth/guards";
import { getGamesHubOverview } from "@/features/games/service";
import { LeaderboardCard } from "@/features/games/leaderboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default async function GamesHubPage() {
  const actor = await getOptionalActor();
  const data = await getGamesHubOverview(actor);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {tr.games.hubTitle}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">{tr.games.hubSubtitle}</p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-elevated px-4 py-2.5">
          <Flame className="h-5 w-5 text-status-easy" />
          <div className="text-xs">
            <p className="font-extrabold tabular-nums text-ink">{data.dailyStreak} Günlük Seri</p>
            <p className="text-ink-muted">{data.gamesPlayedCount} oyun tamamlandı</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="space-y-2 bg-surface-elevated p-5">
          <Gamepad2 className="h-6 w-6 text-accent" />
          <h2 className="text-base font-extrabold text-ink">{tr.games.matchTitle}</h2>
          <p className="text-xs text-ink-muted">{tr.games.matchDesc}</p>
        </Card>
        <Card className="space-y-2 bg-surface-elevated p-5">
          <Rocket className="h-6 w-6 text-accent" />
          <h2 className="text-base font-extrabold text-ink">{tr.games.blastTitle}</h2>
          <p className="text-xs text-ink-muted">{tr.games.blastDesc}</p>
        </Card>
        <Card className="space-y-2 bg-surface-elevated p-5">
          <Grid2x2 className="h-6 w-6 text-accent" />
          <h2 className="text-base font-extrabold text-ink">{tr.games.blocksTitle}</h2>
          <p className="text-xs text-ink-muted">{tr.games.blocksDesc}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
            Bir Set Seç ve Hemen Oyna
          </h2>
          {data.playableSets.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-muted">
              Oynamak için önce bir bilgi kartı seti oluşturun.
            </Card>
          ) : (
            <div className="space-y-3">
              {data.playableSets.map((set) => (
                <Card key={set.id} className="p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="text-base font-bold text-ink">{set.title}</h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {set._count.cards} terim • {set.owner.name}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/sets/${set.id}/match`}>
                        <Button variant="primary" size="sm">
                          Eşleştir
                        </Button>
                      </Link>
                      <Link href={`/sets/${set.id}/blast`}>
                        <Button variant="secondary" size="sm">
                          Blast
                        </Button>
                      </Link>
                      <Link href={`/sets/${set.id}/blocks`}>
                        <Button variant="secondary" size="sm">
                          Bloklar
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <LeaderboardCard entries={data.leaderboard} />

          <Card className="space-y-3 bg-surface-elevated p-5">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-accent" />
              <h3 className="text-base font-extrabold text-ink">{tr.games.badgesTitle}</h3>
            </div>
            <div className="space-y-2.5">
              {data.badges.map((badge) => (
                <div
                  key={badge.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-card p-3"
                >
                  <div>
                    <p className="text-xs font-bold text-ink">{badge.title}</p>
                    <p className="text-[11px] text-ink-muted">{badge.description}</p>
                  </div>
                  <Badge variant={badge.unlocked ? "success" : "default"}>
                    {badge.unlocked ? "Açık" : "Kilitli"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

