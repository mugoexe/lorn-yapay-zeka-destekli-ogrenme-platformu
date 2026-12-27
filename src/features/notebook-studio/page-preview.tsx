"use client";
import { useEffect, useState } from "react";
import type { PdfWord } from "@/server/documents/preview";
import { locate } from "./anchors";
export function PagePreview({ url, quote, claim }: { url: string; quote: string; claim: string }) {
  const [page, setPage] = useState<{ image: string; words: PdfWord[] } | null>();
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    setPage(undefined);
    fetch(url + "&preview=1", { signal: ctl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!ctl.signal.aborted) setPage(data);
      })
      .catch(() => {
        if (!ctl.signal.aborted) setPage(null);
      });
    return () => ctl.abort();
  }, [url]);
  if (!page)
    return (
      <p className="text-xs text-ink-muted" role="status">
        {page === null
          ? "Önizleme açılamadı. Kaynak seçimini ve sürümünü kontrol et."
          : "Sayfa hazırlanıyor…"}
      </p>
    );
  const boxes = locate(page.words, quote, claim);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span>
          {boxes.length ? "Alıntının eşleşen bölümü" : "Kesin konum bulunamadı · Tam sayfa"}
        </span>
        <button type="button" className="font-semibold text-accent" onClick={() => setZoom(!zoom)}>
          {zoom ? "Sığdır" : "Büyüt"}
        </button>
      </div>
      <div className="max-h-[40vh] overflow-auto rounded-lg border border-line" tabIndex={0}>
        <div className="relative" style={{ width: zoom ? "220%" : "100%" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Kaynağın özgün PDF sayfası" src={page.image} className="block w-full" />
          {boxes.map((b, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute bg-amber-300/50 ring-1 ring-amber-500"
              style={{
                left: b.x * 100 + "%",
                top: b.y * 100 + "%",
                width: b.w * 100 + "%",
                height: b.h * 100 + "%",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
