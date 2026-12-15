"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit3, Trash2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { deleteStudySetAction } from "@/features/sets/actions";
import { ShareResourceButton } from "@/features/social/share-resource-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export function SetDetailActions({ setId, canEdit }: { setId: string; canEdit: boolean }) {
  const router = useRouter();
  const { notify } = useToast();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  if (!canEdit) return null;

  async function handleDelete() {
    setDeleting(true);
    const res = await deleteStudySetAction({ id: setId });
    setDeleting(false);
    if (!res.ok) {
      notify(res.error ?? "Set silinemedi.", "error");
      return;
    }
    notify("Bilgi kartı seti silindi.", "success");
    router.push("/library");
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <ShareResourceButton resourceType="SET" resourceId={setId} />
        <Link href={`/sets/${setId}/edit`}>
          <Button variant="secondary" size="sm">
            <Edit3 className="h-4 w-4" />
            {tr.sets.editSetBtn}
          </Button>
        </Link>
        <Button variant="danger" size="sm" onClick={() => setConfirmOpen(true)}>
          <Trash2 className="h-4 w-4" />
          {tr.sets.deleteSetBtn}
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Bilgi Kartı Setini Sil"
        description="Bu set ve içindeki tüm bilgi kartları kalıcı olarak silinecektir. Onaylıyor musunuz?"
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
            {tr.common.cancel}
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={deleting}>
            {tr.library.deleteConfirm}
          </Button>
        </div>
      </Dialog>
    </>
  );
}

