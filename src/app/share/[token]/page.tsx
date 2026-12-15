import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { AppError, getOptionalActor } from "@/server/auth/guards";
import { getSharedResourceByToken } from "@/features/social/share-service";
import { SharePreviewCard } from "@/features/social/share-preview-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface ShareTokenPageProps {
  params: Promise<{ token: string }>;
}

export default async function ShareTokenPage({ params }: ShareTokenPageProps) {
  const { token } = await params;
  const actor = await getOptionalActor();

  try {
    const preview = await getSharedResourceByToken(token, actor);
    return <SharePreviewCard preview={preview} isAuthenticated={Boolean(actor)} />;
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) {
      notFound();
    }
    if (err instanceof AppError && err.statusCode === 403) {
      return (
        <div className="mx-auto max-w-lg py-12">
          <Card className="p-8 text-center">
            <Lock className="mx-auto h-10 w-10 text-accent" />
            <h1 className="mt-3 text-xl font-extrabold text-ink">Sınıf Üyeliği Gerekiyor</h1>
            <p className="mt-2 text-sm text-ink-muted">{err.message}</p>
            <div className="mt-6 flex justify-center gap-2">
              {!actor ? (
                <Link href="/login">
                  <Button variant="primary">Giriş Yap</Button>
                </Link>
              ) : (
                <Link href="/classes">
                  <Button variant="primary">Sınıflarıma Git</Button>
                </Link>
              )}
            </div>
          </Card>
        </div>
      );
    }
    throw err;
  }
}

