"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NotesError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl py-12">
      <Card className="p-8 text-center">
        <h2 className="text-xl font-bold text-ink">
          Notlarınız Yüklenirken Bir Sorun Oluştu
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Yerel veritabanı okunurken geçici bir hata meydana geldi. Lütfen tekrar deneyin.
        </p>
        <div className="mt-5 flex justify-center">
          <Button onClick={reset}>Yeniden Dene</Button>
        </div>
      </Card>
    </div>
  );
}
