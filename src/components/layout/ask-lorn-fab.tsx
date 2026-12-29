"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, Lock, Sparkles } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function AskLornFab({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [question, setQuestion] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [reply, setReply] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const contextLabel = pathname.startsWith("/notebooks/")
    ? "Aktif Bağlam: Seçili PDF Defteri"
    : pathname.startsWith("/sets/")
      ? "Aktif Bağlam: Bilgi Kartı Seti"
      : "Genel Sokratik Asistan";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated || !question.trim() || pending) return;

    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/socratic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, pathname }),
      });
      const data = (await res.json()) as { ok: boolean; answer?: string; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Yanıt alınamadı.");
      } else {
        setReply(data.answer ?? "");
        setQuestion("");
      }
    } catch {
      setError("Ağ bağlantısı hatası oluştu.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="no-print">
        <button
          type="button"
          title={tr.brand.askAssistant}
          onClick={() => setOpen(true)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card hover:bg-card-hover"
        >
          <span className="sr-only">{tr.brand.askAssistant}</span>
          <Sparkles className="h-4 w-4 text-accent" />
        </button>
      </div>

      {open &&
        createPortal(
          <Dialog
            open={open}
            onOpenChange={setOpen}
            title={tr.assistantModal.title}
            description={tr.assistantModal.description}
          >
            {!isAuthenticated ? (
              <div className="space-y-4 rounded-xl border border-line bg-card p-5 text-center">
                <Lock className="mx-auto h-7 w-7 text-accent" />
                <p className="text-sm text-ink">
                  Sokratik yapay zekâ asistanını kullanmak ve kaynaklarınıza bağlı ipuçları almak
                  için oturum açın.
                </p>
                <div className="flex justify-center gap-2">
                  <Link href="/login" onClick={() => setOpen(false)}>
                    <Button variant="primary" size="sm">
                      {tr.topbar.loginBtn}
                    </Button>
                  </Link>
                  <Link href="/register" onClick={() => setOpen(false)}>
                    <Button variant="secondary" size="sm">
                      {tr.topbar.registerBtn}
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <Badge variant="accent">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  {contextLabel}
                </Badge>

                {error ? (
                  <div className="rounded-xl border border-status-repeat/40 bg-status-repeat/15 p-3 text-xs text-status-repeat">
                    {error}
                  </div>
                ) : null}

                {reply ? (
                  <div className="whitespace-pre-line rounded-xl border border-line bg-card p-4 text-sm leading-relaxed text-ink">
                    {reply}
                  </div>
                ) : null}

                <form onSubmit={handleSubmit} className="space-y-3">
                  <Input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={tr.assistantModal.inputPlaceholder}
                    aria-label={tr.assistantModal.inputPlaceholder}
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>
                      {tr.assistantModal.close}
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={pending || question.trim().length < 3}
                    >
                      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {tr.assistantModal.send}
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </Dialog>,
          document.body,
        )}
    </>
  );
}
