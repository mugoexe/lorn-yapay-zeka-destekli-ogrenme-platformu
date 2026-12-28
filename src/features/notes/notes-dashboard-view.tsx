"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  FilePlus2,
  FileText,
  FileUp,
  Layers,
  Pin,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  createNotePageAction,
  importMarkdownNoteAction,
} from "./actions";
import { NotePageTree } from "./page-tree";
import type { NotePageTreeItem } from "./service";

interface NotesDashboardViewProps {
  pages: NotePageTreeItem[];
}

const NOTE_TEMPLATES = [
  {
    id: "lecture",
    icon: "📘",
    coverColor: "indigo" as const,
    title: "Mühendislik & Sayısal Ders Notu (LaTeX + Diyagram)",
    desc: "Fosforlu vurgu, LaTeX formül bloğu, Mermaid akış şeması ve [[Sayfa]] bağlantısı",
    markdown: [
      "## 1. Sinyal ve Sistem Özeti",
      "Önemli kural: ==sari:Nyquist örnekleme frekansı== en yüksek frekans bileşeninin **en az iki katı** olmalıdır (`fs >= 2 * fmax`).",
      "",
      "$$",
      "X(\\omega) = \\int_{-\\infty}^{\\infty} x(t) e^{-j \\omega t} dt",
      "$$",
      "",
      "## 2. İşleme Akış Diyagramı",
      "```mermaid",
      "graph LR",
      "  A[Analog Sinyal] --> B{Örnekleme fs}",
      "  B -->|fs >= 2fmax| C((Kayıpsız Dijital))",
      "  B -.->|fs < 2fmax| D[Aliasing Bozulması]",
      "```",
      "",
      "## 3. Hızlı Kart Adayları",
      "Nyquist Teoremi :: Sinyalin kayıpsız geri çatılması için örnekleme hızının maksimum frekansın iki katını aşması kuralı",
    ].join("\n"),
  },
  {
    id: "qa-toggle",
    icon: "🎯",
    coverColor: "emerald" as const,
    title: "Soru – Cevap & Aktif Tekrar Defteri",
    desc: "Açılır sorular (Toggle), satır içi gizli {{boşluk}} hapları ve bilgi kartı üretimi",
    markdown: [
      "## Açılır Soru-Cevap Blokları",
      "<details>",
      "<summary>HTTP 401 ile 403 arasındaki temel fark nedir?</summary>",
      "401 kimlik doğrulama eksikliğini, 403 ise kimliği doğrulanmış kullanıcının yetkisizliğini belirtir.",
      "</details>",
      "",
      "## Satır İçi Gizli Cevaplar (Tıkla & Gör)",
      "Aşırı istek gönderildiğinde sunucu {{HTTP 429}} döndürür ve istemci {{Exponential Backoff}} uygular.",
    ].join("\n"),
  },
  {
    id: "weekly",
    icon: "📅",
    coverColor: "amber" as const,
    title: "Vize / Proje Çalışma Planı",
    desc: "Haftalık kontrol listesi, bağlantılı [[Not Sayfaları]] ve ders takip tablosu",
    markdown: [
      "## Bu Haftanın Hedefleri",
      "- [ ] Ders PDF'ini Kaynak Defteri'ne yükle ve 'Yan Yana Not Tut' ile özet çıkar",
      "- [ ] Kritik şemaları Ctrl+V ile bu sayfaya yapıştır veya /cizim ile çiz",
      "- [ ] İlgili kavramı [[Soru – Cevap & Aktif Tekrar Defteri]] sayfasına bağla",
      "",
      "## Ders Takip Tablosu",
      "| Ders / Konu | Durum | Tekrar Hedefi |",
      "| --- | --- | --- |",
      "| 1. Ünite | Başlandı | 15 Kart |",
      "| 2. Ünite | Planlandı | 20 Kart |",
    ].join("\n"),
  },
];

export function NotesDashboardView({ pages }: NotesDashboardViewProps) {
  const router = useRouter();
  const { notify } = useToast();
  const [creating, setCreating] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [importTitle, setImportTitle] = React.useState("");
  const [importMarkdown, setImportMarkdown] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  const pinnedPages = React.useMemo(
    () => pages.filter((p) => p.isPinned),
    [pages],
  );

  async function handleCreateBlankPage(parentId?: string | null) {
    if (creating) return;
    setCreating(true);
    const res = await createNotePageAction({
      title: parentId ? "Yeni Alt Sayfa" : "Başlıksız Not Sayfası",
      icon: "📝",
      parentId: parentId ?? null,
    });
    setCreating(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    router.push(`/notes/${res.data.id}`);
  }

  async function handleCreateFromTemplate(tpl: (typeof NOTE_TEMPLATES)[number]) {
    if (creating) return;
    setCreating(true);
    const res = await createNotePageAction({
      title: tpl.title,
      icon: tpl.icon,
      coverColor: tpl.coverColor,
      initialMarkdown: tpl.markdown,
    });
    setCreating(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`"${tpl.title}" şablonu oluşturuldu.`, "success");
    router.push(`/notes/${res.data.id}`);
  }

  function handleMarkdownFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_048_576) {
      notify("Markdown dosyası en fazla 1 MB boyutunda olabilir.", "error");
      e.target.value = "";
      return;
    }
    const baseName = file.name.replace(/\.(md|markdown|txt)$/i, "").trim();
    if (baseName && !importTitle.trim()) {
      setImportTitle(baseName.slice(0, 140));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImportMarkdown(reader.result.slice(0, 120_000));
      }
    };
    reader.readAsText(file, "utf-8");
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!importTitle.trim() || !importMarkdown.trim()) {
      notify("Başlık ve Markdown içeriği gereklidir.", "error");
      return;
    }
    setImporting(true);
    const res = await importMarkdownNoteAction({
      title: importTitle.trim(),
      markdown: importMarkdown,
    });
    setImporting(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setImportOpen(false);
    setImportTitle("");
    setImportMarkdown("");
    notify("Markdown notu yerel çalışma alanınıza aktarıldı.", "success");
    router.push(`/notes/${res.data.id}`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            Yerel Blok Çalışma Alanı • PDF & Bilgi Kartı Köprülü
          </div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Notlarım ve Çalışma Sayfalarım
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            Alt sayfalar, <code className="rounded bg-surface-elevated px-1.5 py-0.5 text-xs text-ink">/</code> blok
            komutları, açılır sorular (Toggle), yapılacaklar listesi ve tek tıkla bilgi kartına
            dönüşen kişisel yerel ders defteriniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => setImportOpen(true)}
            disabled={creating}
          >
            <FileUp className="h-4 w-4" />
            Markdown (.md) İçe Aktar
          </Button>
          <Button
            onClick={() => handleCreateBlankPage(null)}
            disabled={creating}
          >
            <FilePlus2 className="h-4 w-4" />
            {creating ? "Oluşturuluyor..." : "Yeni Sayfa"}
          </Button>
        </div>
      </div>

      {/* Hızlı Şablonlar */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Hızlı Başlangıç Şablonları
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-3">
          {NOTE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              disabled={creating}
              onClick={() => handleCreateFromTemplate(tpl)}
              className="group text-left"
            >
              <Card className="flex h-full flex-col justify-between gap-3 p-4 transition-colors group-hover:border-accent group-hover:bg-card-hover">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{tpl.icon}</span>
                    <Badge variant="accent">Şablon</Badge>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-ink">{tpl.title}</h3>
                  <p className="mt-1 text-xs text-ink-muted">{tpl.desc}</p>
                </div>
                <span className="text-xs font-semibold text-accent">
                  Şablonla Sayfa Aç →
                </span>
              </Card>
            </button>
          ))}
        </div>
      </section>

      {/* Sabitlenen Sayfalar */}
      {pinnedPages.length > 0 ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-muted">
            <Pin className="h-3.5 w-3.5 text-accent" />
            Sabitlenen Sayfalar
          </h2>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {pinnedPages.map((p) => (
              <Link key={p.id} href={`/notes/${p.id}`}>
                <Card className="flex items-center gap-3 p-4 hover:bg-card-hover">
                  <span className="text-2xl">{p.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">{p.title}</p>
                    <p className="text-xs text-ink-muted">
                      Son düzenleme:{" "}
                      {new Date(p.updatedAt).toLocaleDateString("tr-TR")}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Sayfa Ağacı ve Liste */}
      {pages.length === 0 ? (
        <Card className="p-10 text-center">
          <FileText className="mx-auto h-10 w-10 text-accent" />
          <h2 className="mt-3 text-lg font-bold text-ink">
            Henüz Kişisel Not Sayfanız Bulunmuyor
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-ink-muted">
            Boş bir sayfa açabilir, yukarıdaki ders şablonlarından birini seçebilir ya da{" "}
            <Link href="/notebooks" className="font-semibold text-accent underline">
              Kaynak Defterleri
            </Link>{" "}
            ekranında PDF özetinizi tek tıkla buraya aktarabilirsiniz.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={() => handleCreateBlankPage(null)} disabled={creating}>
              <FilePlus2 className="h-4 w-4" />
              İlk Not Sayfamı Aç
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Sayfa Hiyerarşisi ({pages.length})
              </h2>
              <button
                type="button"
                onClick={() => handleCreateBlankPage(null)}
                className="text-xs font-semibold text-accent hover:underline"
              >
                + Kök Sayfa
              </button>
            </div>
            <NotePageTree
              pages={pages}
              onCreateSubpage={(parentId) => handleCreateBlankPage(parentId)}
            />
          </Card>

          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Son Düzenlenen Sayfalar
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[...pages]
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .slice(0, 12)
                .map((page) => (
                  <Link key={page.id} href={`/notes/${page.id}`}>
                    <Card className="flex h-full flex-col justify-between gap-3 p-4 hover:bg-card-hover">
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-xl">
                          {page.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-bold text-ink">
                            {page.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            {new Date(page.updatedAt).toLocaleString("tr-TR", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          {page.notebookId ? (
                            <>
                              <BookOpen className="h-3.5 w-3.5 text-accent" />
                              Kaynak Defteri Bağlı
                            </>
                          ) : (
                            <>
                              <Layers className="h-3.5 w-3.5 text-ink-muted" />
                              Blok Sayfası
                            </>
                          )}
                        </span>
                        <span className="font-semibold text-accent">Aç →</span>
                      </div>
                    </Card>
                  </Link>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Markdown İçe Aktar Penceresi */}
      <Dialog
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Markdown (.md) / Notion Notu İçe Aktar"
        description="Bilgisayarınızdaki veya cihazınızdaki bir .md dosyasını seçin ya da Markdown metnini doğrudan yapıştırın."
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
              Dosyadan Seç (.md / .txt)
            </label>
            <input
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              onChange={handleMarkdownFilePick}
              className="block w-full rounded-xl border border-line bg-surface p-2 text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink-on"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
              Sayfa Başlığı
            </label>
            <Input
              value={importTitle}
              onChange={(e) => setImportTitle(e.target.value)}
              placeholder="Örn. İşletim Sistemleri — Bellek Yönetimi"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
              Markdown İçeriği
            </label>
            <textarea
              rows={8}
              value={importMarkdown}
              onChange={(e) => setImportMarkdown(e.target.value)}
              placeholder={"# Başlık\n- [ ] Yapılacak madde\nKavram :: Tanım"}
              className="w-full rounded-xl border border-line bg-surface p-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setImportOpen(false)}
            >
              İptal
            </Button>
            <Button type="submit" disabled={importing}>
              {importing ? "Aktarılıyor..." : "Blok Sayfasına Dönüştür"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
