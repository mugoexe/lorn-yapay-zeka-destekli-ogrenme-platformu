import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getOptionalActor } from "@/server/auth/guards";
import { getAdminDashboardData } from "@/features/admin/service";
import { AdminDashboardView } from "@/features/admin/admin-dashboard-view";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default async function AdminPage() {
  const actor = await getOptionalActor();
  if (!actor) {
    redirect("/login");
  }

  if (actor.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg py-16">
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-danger" />
          <h1 className="mt-3 text-xl font-extrabold text-ink">403 — Yetkisiz Erişim</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Bu yönetim paneli yalnızca sistem yöneticileri (ADMIN) tarafından görüntülenebilir.
          </p>
          <Link href="/library" className="mt-6 inline-block">
            <Button variant="primary">Kütüphaneme Dön</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const data = await getAdminDashboardData(actor);

  return (
    <AdminDashboardView
      currentAdminId={actor.id}
      users={data.users}
      publicSets={data.publicSets}
      publicNotebooks={data.publicNotebooks}
      aiStats={{
        ...data.aiStats,
        recentLogs: data.aiStats.recentLogs.map((l) => ({
          ...l,
          createdAt: l.createdAt.toISOString(),
        })),
      }}
      auditLogs={data.auditLogs.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}

