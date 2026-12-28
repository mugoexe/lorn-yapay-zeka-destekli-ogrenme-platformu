import Link from "next/link";
import { FileText } from "lucide-react";
import { getOptionalActor } from "@/server/auth/guards";
import { listUserNotePages } from "@/features/notes/service";
import { NotesDashboardView } from "@/features/notes/notes-dashboard-view";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function NotesHomePage() {
  const actor = await getOptionalActor();

  if (!actor) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="p-8 text-center">
          <FileText className="mx-auto h-11 w-11 text-accent" />
          <h1 className="mt-3 text-2xl font-extrabold text-ink">
            Kişisel Blok Notları ve Çalışma Alanı
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Cihazınızda yerel olarak saklanan alt sayfalı ders notları oluşturmak, PDF
            özetlerinizi bloklara aktarmak ve notlarınızdan tek tıkla bilgi kartları üretmek
            için oturum açın.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/login">
              <Button>Giriş Yap</Button>
            </Link>
            <Link href="/register">
              <Button variant="secondary">Hesap Oluştur</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const pages = await listUserNotePages(actor);
  return <NotesDashboardView pages={pages} />;
}
