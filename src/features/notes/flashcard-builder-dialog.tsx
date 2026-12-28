"use client";

import * as React from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { createStudySetFromNoteAction } from "./actions";
import type { FlashcardCandidate } from "./markdown-bridge";

interface FlashcardBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pageId: string;
  pageTitle: string;
  candidates: FlashcardCandidate[];
  onCreated: () => void;
}

export function FlashcardBuilderDialog({
  open,
  onOpenChange,
  pageId,
  pageTitle,
  candidates,
  onCreated,
}: FlashcardBuilderDialogProps) {
  const { notify } = useToast();
  const [deckTitle, setDeckTitle] = React.useState(`${pageTitle} — Kartlar`);
  const [embedInPage, setEmbedInPage] = React.useState(true);
  const [draftCards, setDraftCards] = React.useState<
    Array<{ term: string; definition: string; hint: string }>
  >([]);
  const [creating, setCreating] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setDeckTitle(`${pageTitle} — Kartlar`);
    setDraftCards(
      candidates.length > 0
        ? candidates.map((c) => ({
            term: c.term,
            definition: c.definition,
            hint: c.hint ?? "",
          }))
        : [{ term: "", definition: "", hint: "" }],
    );
  }, [open, pageTitle, candidates]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validCards = draftCards.filter(
      (c) => c.term.trim().length > 0 && c.definition.trim().length > 0,
    );
    if (validCards.length === 0) {
      notify("En az 1 geçerli terim ve tanım girmelisiniz.", "error");
      return;
    }

    setCreating(true);
    const res = await createStudySetFromNoteAction({
      pageId,
      title: deckTitle.trim() || `${pageTitle} — Kartlar`,
      embedInPage,
      cards: validCards,
    });
    setCreating(false);

    if (!res.ok) {
      notify(res.error, "error");
      return;
    }

    onOpenChange(false);
    notify(
      `${res.data.cardCount} kartlık "${res.data.title}" seti oluşturuldu!`,
      "success",
    );
    onCreated();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Not Sayfasından Bilgi Kartı Seti Yarat"
      description="Sayfadaki Toggle blokları, 'Terim :: Tanım' satırları, {{boşluk}} cümleleri ve tablolar otomatik tarandı. Düzenleyip seti doğrudan bu sayfaya gömebilirsiniz."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-muted">
            Bilgi Kartı Seti Başlığı
          </label>
          <Input
            value={deckTitle}
            onChange={(e) => setDeckTitle(e.target.value)}
            required
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-line bg-surface p-3">
          <div>
            <p className="text-xs font-bold text-ink">
              Seti Bu Not Sayfasının İçine Göm
            </p>
            <p className="text-[11px] text-ink-muted">
              Not çalışırken sayfadan çıkmadan kartları çevirip kendinizi deneyebilirsiniz.
            </p>
          </div>
          <Switch checked={embedInPage} onCheckedChange={setEmbedInPage} />
        </div>

        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {draftCards.map((card, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-line bg-surface p-3"
            >
              <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
                <span>Kart #{idx + 1}</span>
                {draftCards.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftCards((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-status-repeat hover:underline"
                  >
                    Kaldır
                  </button>
                ) : null}
              </div>
              <Input
                value={card.term}
                onChange={(e) =>
                  setDraftCards((prev) =>
                    prev.map((c, i) =>
                      i === idx ? { ...c, term: e.target.value } : c,
                    ),
                  )
                }
                placeholder="Terim veya Soru (Ön Yüz)"
              />
              <textarea
                rows={2}
                value={card.definition}
                onChange={(e) =>
                  setDraftCards((prev) =>
                    prev.map((c, i) =>
                      i === idx ? { ...c, definition: e.target.value } : c,
                    ),
                  )
                }
                placeholder="Tanım veya Cevap (Arka Yüz)"
                className="w-full rounded-xl border border-line bg-card p-2.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              setDraftCards((prev) => [
                ...prev,
                { term: "", definition: "", hint: "" },
              ])
            }
          >
            + Yeni Kart Satırı Ekle
          </Button>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              İptal
            </Button>
            <Button type="submit" disabled={creating}>
              {creating
                ? "Oluşturuluyor..."
                : `Seti Oluştur (${draftCards.filter((c) => c.term.trim() && c.definition.trim()).length} Kart)`}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
