"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { createNotebookAction } from "@/features/notebook-studio/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export function CreateNotebookButton({ isAuthenticated }: { isAuthenticated: boolean }) {
  const router = useRouter();
  const { notify } = useToast();
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    setSaving(true);
    const res = await createNotebookAction({ title, description: desc, folderId: null });
    setSaving(false);
    if (!res.ok || !res.data?.id) {
      notify(res.error ?? "Not defteri oluşturulamadı.", "error");
      return;
    }
    setOpen(false);
    setTitle("");
    setDesc("");
    router.push(`/notebooks/${res.data.id}`);
  }

  return (
    <>
      <Button
        variant="primary"
        onClick={() => (isAuthenticated ? setOpen(true) : router.push("/login"))}
      >
        <Plus className="h-4 w-4" />
        {tr.notebook.newNotebookBtn}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Yeni AI Kaynak Defteri"
        description="PDF ders notlarınızı ve makalelerinizi yükleyip atıflı özetler üretin."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn. Makine Öğrenmesi — Vize Çalışma Defteri"
          />
          <Input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Açıklama (isteğe bağlı)"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {tr.common.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={saving || title.trim().length < 2}>
              Oluştur
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

