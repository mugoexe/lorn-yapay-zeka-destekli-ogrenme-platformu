import { BookOpen, FileText, Layers, Search, Sparkles, Volume2 } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const filterTabs = [
  tr.library.tabs.flashcards,
  tr.library.tabs.notebooks,
  tr.library.tabs.activities,
  tr.library.tabs.classes,
  tr.library.tabs.folders,
  tr.library.tabs.practiceTests,
];

const sampleMaterials = [
  {
    id: "set-ml",
    kind: "PDF Not Defteri + Kart Seti",
    title: "Makine Öğrenmesi: Model Başarı Metrikleri (Accuracy, Precision, Recall, F1)",
    meta: "24 terim • 4 PDF kaynağı ([1]..[14] atıflı) • SM-2 aktif",
    badge: "Studio Sentezi",
  },
  {
    id: "set-en",
    kind: "Bilgi Kartı Seti",
    title: "Akademik İngilizce — Temel Kavramlar ve Telaffuz",
    meta: "11 terim • TTS sesli okuma aktif • Son çalışma: Bugün",
    badge: "SM-2 Tekrar",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {tr.library.heading}
        </h1>
        <p className="max-w-3xl text-sm text-ink-muted sm:text-base">{tr.library.subtitle}</p>
      </section>

      <nav aria-label="Kütüphane kategorileri" className="flex flex-wrap gap-2">
        {filterTabs.map((tab, index) => (
          <button
            key={tab}
            type="button"
            className={
              index === 0
                ? "min-h-[40px] rounded-full border-2 border-ink bg-surface-elevated px-4 py-1.5 text-sm font-semibold text-ink"
                : "min-h-[40px] rounded-full border border-line bg-card/70 px-4 py-1.5 text-sm font-medium text-ink-muted transition-colors hover:bg-card hover:text-ink"
            }
          >
            {tab}
          </button>
        ))}
      </nav>

      <Card className="border-line bg-card/90">
        <div className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-accent">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                {tr.library.createSetBannerTitle}
              </h2>
              <p className="text-xs text-ink-muted">
                Quizlet bilgi kartı setleri ve Google NotebookLM PDF özetleme stüdyosu tek akışta.
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
            <Button variant="secondary" size="md">
              <FileText className="h-4 w-4 text-accent" />
              {tr.library.uploadPdfCta}
            </Button>
            <Button variant="primary" size="md">
              {tr.library.createSetCta}
            </Button>
          </div>
        </div>
      </Card>

      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
          {tr.library.filterAll}
        </span>
        <label className="relative block w-full sm:max-w-md">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            placeholder={tr.library.searchSetsPlaceholder}
            aria-label={tr.library.searchSetsPlaceholder}
            className="h-11 w-full rounded-xl border border-line bg-card pl-4 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
          />
        </label>
      </div>

      <section aria-labelledby="recent-materials-heading" className="space-y-3">
        <h2 id="recent-materials-heading" className="text-sm font-semibold uppercase tracking-wider text-ink-muted">
          {tr.library.sampleSetsTitle}
        </h2>
        <div className="grid gap-4">
          {sampleMaterials.map((item) => (
            <Card key={item.id} className="hover:bg-card-hover">
              <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-accent">{item.kind}</p>
                    <h3 className="mt-0.5 text-base font-bold text-ink">{item.title}</h3>
                    <p className="mt-1 text-xs text-ink-muted">{item.meta}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Badge variant="success">{item.badge}</Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="bg-surface-elevated">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Volume2 className="h-4 w-4 text-accent" />
                {tr.library.sm2PreviewTitle}
              </CardTitle>
              <Badge variant="default">SM-2</Badge>
            </div>
            <CardDescription>
              Her bilgi kartı sonrasında unutma eğrisini kıran dinamik tekrar planlayıcısı:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.values(tr.library.sm2Ratings).map((rating) => (
                <div
                  key={rating.label}
                  className="rounded-xl border border-line bg-card p-3 text-center"
                >
                  <p className="text-sm font-bold text-ink">{rating.label}</p>
                  <p className="mt-1 text-xs tabular-nums text-ink-muted">{rating.interval}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-studio">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent" />
                {tr.library.studioPreviewTitle}
              </CardTitle>
              <Badge variant="accent">8 Çıktı Türü</Badge>
            </div>
            <CardDescription>
              Seçili PDF ders kaynaklarından tek tıkla üretilen aktif çalışma araçları:
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tr.library.studioTools.map((tool) => (
                <div
                  key={tool.id}
                  className="rounded-xl border border-line bg-studio-tile p-2.5 text-left"
                >
                  <p className="text-xs font-semibold text-ink">{tool.title}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-ink-muted">{tool.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

