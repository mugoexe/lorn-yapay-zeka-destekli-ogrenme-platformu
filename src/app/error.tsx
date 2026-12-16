"use client";

import * as React from "react";
import Link from "next/link";
import { AlertOctagon, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center justify-center py-12">
      <Card className="w-full space-y-5 border-status-repeat/40 bg-surface-elevated p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-status-repeat/15 text-status-repeat">
          <AlertOctagon className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-extrabold uppercase tracking-widest text-status-repeat">
            500 — Geçici Sistem Hatası
          </p>
          <h1 className="text-2xl font-extrabold text-ink">
            Veriler Yüklenirken Bir Sorun Oluştu
          </h1>
          <p className="text-sm text-ink-muted">
            Çalışma ilerlemeniz güvende. Sayfayı yeniden deneyebilir veya ana kütüphaneye dönebilirsiniz.
          </p>
          {error.digest ? (
            <p className="font-mono text-[11px] text-ink-muted">Hata Kodu: {error.digest}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Button variant="primary" onClick={() => reset()}>
            <RotateCcw className="h-4 w-4" />
            Tekrar Dene
          </Button>
          <Link href="/library">
            <Button variant="secondary">
              <Home className="h-4 w-4" />
              Kütüphaneme Dön
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

