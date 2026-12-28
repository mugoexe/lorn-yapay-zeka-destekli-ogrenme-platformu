"use client";

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NoteDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl py-12">
      <Card className="p-8 text-center">
        <h2 className="text-xl font-bold text-ink">
          Not Sayfası Açılamadı
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Sayfa verileri yüklenirken beklenmeyen bir hata oluştu.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Button onClick={reset}>Tekrar Dene</Button>
          <Link href="/notes">
            <Button variant="secondary">Notlarıma Dön</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
