"use client";

import { AlertTriangle } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function LibraryError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg py-12">
      <Card className="p-8 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-status-repeat" />
        <h2 className="mt-3 text-lg font-bold text-ink">{tr.common.errorTitle}</h2>
        <Button variant="primary" className="mt-5" onClick={reset}>
          {tr.common.retry}
        </Button>
      </Card>
    </div>
  );
}

