import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center justify-center py-12">
      <Card className="w-full space-y-5 bg-surface-elevated p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-subtle text-accent">
          <Compass className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-extrabold uppercase tracking-widest text-accent">
            404 — Sayfa Bulunamadı
          </p>
          <h1 className="text-2xl font-extrabold text-ink">
            Aradığınız Çalışma Alanına Ulaşılamadı
          </h1>
          <p className="text-sm text-ink-muted">
            Bağlantı adresi değişmiş, içerik silinmiş veya özel erişim kapsamına alınmış olabilir.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link href="/library">
            <Button variant="primary">
              <Home className="h-4 w-4" />
              Kütüphaneme Dön
            </Button>
          </Link>
          <Link href="/notebooks">
            <Button variant="secondary">AI Kaynak Defterleri</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

