"use client";

import * as React from "react";
import { Copy, Download, FileJson, FileSpreadsheet } from "lucide-react";
import {
  formatDeckAsAnkiTxt,
  formatDeckAsCsv,
  formatDeckAsPortableJson,
  formatDeckAsQuizletTsv,
  type ExportableCardItem,
} from "@/features/sets/deck-export";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

interface ExportDeckButtonProps {
  title: string;
  description: string | null;
  cards: ExportableCardItem[];
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ExportDeckButton({ title, description, cards }: ExportDeckButtonProps) {
  const { notify } = useToast();
  const [open, setOpen] = React.useState(false);

  const slug =
    title
      .toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9ğüşıöç]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "lorn-set";

  function handleDownloadAnki() {
    const txt = formatDeckAsAnkiTxt(title, cards);
    triggerFileDownload(txt, `${slug}-anki.txt`, "text/plain;charset=utf-8");
    notify("Anki uyumlu deste dosyası (.txt) indirildi!", "success");
  }

  function handleDownloadCsv() {
    const csv = formatDeckAsCsv(cards);
    triggerFileDownload(csv, `${slug}.csv`, "text/csv;charset=utf-8");
    notify("CSV dosyası indirildi!", "success");
  }

  function handleDownloadJson() {
    const json = formatDeckAsPortableJson(title, description, cards);
    triggerFileDownload(json, `${slug}.lorn.json`, "application/json;charset=utf-8");
    notify("Taşınabilir LORN JSON paketi indirildi!", "success");
  }

  async function handleCopyTsv() {
    const tsv = formatDeckAsQuizletTsv(cards);
    try {
      await navigator.clipboard.writeText(tsv);
      notify(`${cards.length} kart sekme ayrımlı (Quizlet/Excel) olarak kopyalandı!`, "success");
    } catch {
      notify("Panoya kopyalanamadı.", "error");
    }
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Download className="h-4 w-4 text-accent" />
        Dışa Aktar (Anki / CSV)
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Desteyi Dışa Aktar (Anki • Quizlet • CSV • JSON)"
        description="Açık veri taşınabilirliği: Bilgi kartlarınızı Anki masaüstü/mobil uygulamasına, Excel'e veya başka bir LORN istemcisine aktarın."
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleDownloadAnki}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-card p-4 text-left transition-colors hover:border-accent hover:bg-card-hover"
          >
            <div className="flex items-center gap-3">
              <Download className="h-5 w-5 text-accent" />
              <div>
                <p className="text-sm font-bold text-ink">Anki Deste Paketi (.txt)</p>
                <p className="text-xs text-ink-muted">
                  Anki &ldquo;Dosyadan İçe Aktar&rdquo; (#separator:tab) resmi formatı
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-accent">İndir</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-card p-4 text-left transition-colors hover:border-accent hover:bg-card-hover"
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-status-easy" />
              <div>
                <p className="text-sm font-bold text-ink">Excel / E-Tablo (.csv)</p>
                <p className="text-xs text-ink-muted">Terim, tanım ve ipucu sütunlu CSV tablosu</p>
              </div>
            </div>
            <span className="text-xs font-bold text-status-easy">İndir</span>
          </button>

          <button
            type="button"
            onClick={handleCopyTsv}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-card p-4 text-left transition-colors hover:border-accent hover:bg-card-hover"
          >
            <div className="flex items-center gap-3">
              <Copy className="h-5 w-5 text-status-warn" />
              <div>
                <p className="text-sm font-bold text-ink">Quizlet / Sekme Metni Kopyala (TSV)</p>
                <p className="text-xs text-ink-muted">
                  Tek tıkla panoya kopyalayıp toplu içe aktarma ekranına yapıştırın
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-status-warn">Kopyala</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="flex w-full items-center justify-between rounded-xl border border-line bg-card p-4 text-left transition-colors hover:border-accent hover:bg-card-hover"
          >
            <div className="flex items-center gap-3">
              <FileJson className="h-5 w-5 text-accent" />
              <div>
                <p className="text-sm font-bold text-ink">LORN Taşınabilir Paket (.lorn.json)</p>
                <p className="text-xs text-ink-muted">Yapılandırılmış tam veri yedekleme formatı</p>
              </div>
            </div>
            <span className="text-xs font-bold text-accent">İndir</span>
          </button>
        </div>
      </Dialog>
    </>
  );
}

