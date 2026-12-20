import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, FileCheck2, Gamepad2, Grid2x2, Layers, Rocket } from "lucide-react";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getStudySetDetailForActor } from "@/features/sets/service";
import { ExportDeckButton } from "@/features/sets/export-deck-button";
import { SetDetailActions } from "@/features/sets/set-detail-actions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface SetDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function SetDetailPage({ params }: SetDetailPageProps) {
  const { id } = await params;
  const actor = await getOptionalActor();

  let studySet;
  try {
    studySet = await getStudySetDetailForActor(id, actor);
  } catch (err) {
    if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) {
      notFound();
    }
    throw err;
  }

  const canEdit = Boolean(actor && (actor.id === studySet.ownerId || actor.role === "ADMIN"));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/library"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Kütüphaneme Dön
      </Link>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{studySet.title}</h1>
            <Badge variant={studySet.visibility === "PUBLIC" ? "success" : "default"}>
              {studySet.visibility}
            </Badge>
          </div>
          {studySet.description ? (
            <p className="text-sm text-ink-muted">{studySet.description}</p>
          ) : null}
          <p className="text-xs text-ink-muted">
            {studySet.cards.length} terim • Oluşturan: {studySet.owner.name}
            {studySet.folder ? ` • Klasör: ${studySet.folder.name}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportDeckButton
            title={studySet.title}
            description={studySet.description}
            cards={studySet.cards.map((c) => ({
              term: c.term,
              definition: c.definition,
              hint: c.hint,
            }))}
          />
          <SetDetailActions setId={studySet.id} canEdit={canEdit} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: "Bilgi Kartları",
            icon: Layers,
            sub: "3B Kart & SM-2",
            href: `/sets/${studySet.id}/study`,
          },
          {
            label: "Öğren (Learn)",
            icon: BookOpen,
            sub: "Adaptif Ustalık",
            href: `/sets/${studySet.id}/learn`,
          },
          {
            label: "Test Çöz / Yazdır",
            icon: FileCheck2,
            sub: "4 Soru Tipi & PDF",
            href: `/sets/${studySet.id}/test`,
          },
          {
            label: "Eşleştir (Match)",
            icon: Gamepad2,
            sub: "Zamana Karşı",
            href: `/sets/${studySet.id}/match`,
          },
          {
            label: "Blast",
            icon: Rocket,
            sub: "Refleks & Kombo",
            href: `/sets/${studySet.id}/blast`,
          },
          {
            label: "Bloklar (Blocks)",
            icon: Grid2x2,
            sub: "6x6 Bulmaca",
            href: `/sets/${studySet.id}/blocks`,
          },
        ].map((mode) => {
          const Icon = mode.icon;
          return (
            <Link key={mode.label} href={mode.href}>
              <Card className="flex h-full items-center gap-2.5 border-accent/35 bg-surface-elevated p-3.5 hover:bg-card-hover">
                <Icon className="h-5 w-5 shrink-0 text-accent" />
                <div>
                  <p className="text-xs font-bold text-ink">{mode.label}</p>
                  <p className="text-[11px] text-ink-muted">{mode.sub}</p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Bu Setteki Terimler ({studySet.cards.length})
        </h2>
        <div className="space-y-3">
          {studySet.cards.map((card, idx) => (
            <Card key={card.id} className="p-4">
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5 sm:border-r sm:border-line sm:pr-4">
                  <span className="text-[11px] font-bold tabular-nums text-ink-muted">
                    #{idx + 1}
                  </span>
                  <p className="mt-0.5 text-base font-bold text-ink">{card.term}</p>
                </div>
                <div className="sm:col-span-7">
                  <p className="text-sm text-ink">{card.definition}</p>
                  {card.hint ? (
                    <p className="mt-1.5 text-xs text-accent">İpucu: {card.hint}</p>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

