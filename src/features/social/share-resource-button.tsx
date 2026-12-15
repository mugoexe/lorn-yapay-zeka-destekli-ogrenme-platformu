"use client";

import * as React from "react";
import { Copy, Link2, Share2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { enableShareLinkAction } from "@/features/social/actions";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface ShareResourceButtonProps {
  resourceType: "SET" | "NOTEBOOK";
  resourceId: string;
}

export function ShareResourceButton({
  resourceType,
  resourceId,
}: ShareResourceButtonProps) {
  const { notify } = useToast();
  const [open, setOpen] = React.useState(false);
  const [visibility, setVisibility] = React.useState<"PUBLIC" | "CLASS_ONLY">("PUBLIC");
  const [shareUrl, setShareUrl] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);

  async function handleGenerateLink() {
    setLoading(true);
    const res = await enableShareLinkAction({
      resourceType,
      resourceId,
      visibility,
    });
    setLoading(false);

    if (!res.ok || !res.data) {
      notify(res.error ?? "Paylaşım bağlantısı oluşturulamadı.", "error");
      return;
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const fullUrl = `${origin}${res.data.sharePath}`;
    setShareUrl(fullUrl);
    notify("Paylaşım bağlantısı hazır.", "success");
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify("Paylaşım bağlantısı panoya kopyalandı!", "success");
    } catch {
      notify("Bağlantı kopyalanamadı, kutudan elle seçebilirsiniz.", "error");
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Share2 className="h-4 w-4" />
        {tr.social.shareBtn}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Salt-Okunur Paylaşım ve Klonlama Bağlantısı"
        description="Bu bağlantıya sahip kullanıcılar içeriğinizi önizleyebilir ve tek tıkla kendi kütüphanelerine kopyalayabilir."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-muted">
              Paylaşım Kapsamı
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["PUBLIC", "Herkese Açık"],
                  ["CLASS_ONLY", "Yalnızca Sınıf Üyeleri"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVisibility(val)}
                  className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                    visibility === val
                      ? "border-accent bg-accent-subtle text-ink"
                      : "border-line bg-card text-ink-muted hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Button
            variant="primary"
            className="w-full"
            disabled={loading}
            onClick={handleGenerateLink}
          >
            <Link2 className="h-4 w-4" />
            {loading ? "Oluşturuluyor..." : "Paylaşım Bağlantısı Üret"}
          </Button>

          {shareUrl ? (
            <div className="space-y-2 rounded-xl border border-line bg-card p-3">
              <p className="text-xs font-semibold text-ink-muted">Paylaşım Adresi</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={shareUrl} aria-label="Paylaşım adresi" />
                <Button variant="secondary" size="sm" onClick={handleCopy}>
                  <Copy className="h-4 w-4" />
                  {tr.notebook.copyBtn}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Dialog>
    </>
  );
}

