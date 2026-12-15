"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CopyPlus, FileText, Layers } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import type { SharedResourcePreview } from "@/features/social/share-service";
import { cloneSharedResourceAction } from "@/features/social/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

interface SharePreviewCardProps {
  preview: SharedResourcePreview;
  isAuthenticated: boolean;
}

export function SharePreviewCard({ preview, isAuthenticated }: SharePreviewCardProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [cloning, setCloning] = React.useState(false);

  async function handleClone() {
    if (!isAuthenticated) {
      notify("Kütüphanenize kopyalamak için önce giriş yapın.", "info");
      router.push("/login");
      return;
    }
    setCloning(true);
    const res = await cloneSharedResourceAction({ shareToken: preview.shareToken });
    setCloning(false);
    if (!res.ok || !res.data) {
      notify(res.error ?? "Kütüphaneye kopyalanamadı.", "error");
      return;
    }
    notify(`"${res.data.title}" kütüphanenize kopyalandı!`, "success");
    router.push(res.data.redirectUrl);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent">
                {preview.resourceType === "SET"
                  ? "Paylaşılan Bilgi Kartı Seti"
                  : "Paylaşılan AI Kaynak Defteri"}
              </Badge>
              <Badge variant="default">{preview.visibility}</Badge>
            </div>
            <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{preview.title}</h1>
            {preview.description ? (
              <p className="text-sm text-ink-muted">{preview.description}</p>
            ) : null}
            <p className="text-xs text-ink-muted">Paylaşan: {preview.ownerName}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={cloning} onClick={handleClone}>
              <CopyPlus className="h-4 w-4" />
              {cloning ? "Kopyalanıyor..." : tr.social.cloneToLibraryBtn}
            </Button>
            {preview.resourceType === "SET" && preview.visibility === "PUBLIC" ? (
              <Link href={`/sets/${preview.id}/study`}>
                <Button variant="secondary">Önizle & Çalış</Button>
              </Link>
            ) : null}
          </div>
        </div>
      </Card>

      {preview.resourceType === "SET" ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-muted">
            <Layers className="h-4 w-4 text-accent" />
            Önizleme Terimleri ({preview.cards.length})
          </h2>
          <div className="space-y-2.5">
            {preview.cards.map((card, idx) => (
              <Card key={card.id} className="p-4">
                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5 sm:border-r sm:border-line sm:pr-4">
                    <span className="text-[11px] font-bold text-ink-muted">#{idx + 1}</span>
                    <p className="font-bold text-ink">{card.term}</p>
                  </div>
                  <div className="sm:col-span-7">
                    <p className="text-sm text-ink">{card.definition}</p>
                    {card.hint ? (
                      <p className="mt-1 text-xs text-accent">İpucu: {card.hint}</p>
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-muted">
              <FileText className="h-4 w-4 text-accent" />
              Kaynaklar ({preview.sources.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {preview.sources.map((src) => (
                <Card key={src.id} className="p-4">
                  <p className="font-bold text-ink">{src.title}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {src.sourceType} • {src.pageCount} sayfa
                  </p>
                </Card>
              ))}
            </div>
          </section>

          {preview.notes.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-muted">
                <BookOpen className="h-4 w-4 text-accent" />
                Özet ve Kaydedilen Notlar
              </h2>
              <div className="space-y-3">
                {preview.notes.map((note) => (
                  <Card key={note.id} className="whitespace-pre-wrap p-4 text-sm text-ink">
                    {note.content}
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

