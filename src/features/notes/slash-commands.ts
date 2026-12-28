import type * as React from "react";
import {
  ChevronRight,
  Code2,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Kanban,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  PenTool,
  Quote,
  Sigma,
  Sparkles,
  Table as TableIcon,
} from "lucide-react";
import type { NoteBlockProps, NoteBlockType } from "./schemas";

export interface SlashCommandOption {
  type: NoteBlockType;
  label: string;
  hint: string;
  keywords: string[];
  icon: React.ComponentType<{ className?: string }>;
  defaultContent?: string;
  defaultProps?: NoteBlockProps;
}

export const SLASH_COMMANDS: SlashCommandOption[] = [
  {
    type: "PARAGRAPH",
    label: "Metin Paragrafı",
    hint: "Zengin ders notu, [[Sayfa]] veya Kavram :: Tanım",
    keywords: ["metin", "text", "p", "paragraf"],
    icon: List,
  },
  {
    type: "HEADING_1",
    label: "Başlık 1",
    hint: "Ana bölüm başlığı — İçindekiler dizinine eklenir (# )",
    keywords: ["h1", "baslik", "başlık", "1"],
    icon: Heading1,
  },
  {
    type: "HEADING_2",
    label: "Başlık 2",
    hint: "Alt konu başlığı — İçindekiler dizinine eklenir (## )",
    keywords: ["h2", "baslik", "başlık", "2"],
    icon: Heading2,
  },
  {
    type: "HEADING_3",
    label: "Başlık 3",
    hint: "Detay başlığı (### )",
    keywords: ["h3", "baslik", "başlık", "3"],
    icon: Heading3,
  },
  {
    type: "TOGGLE",
    label: "Açılır Blok (Toggle Soru-Cevap)",
    hint: "Gizli cevaplı blok — tek tıkla bilgi kartına dönüşür (>> )",
    keywords: ["toggle", "acilir", "açılır", "soru", "kart"],
    icon: ChevronRight,
    defaultProps: { collapsed: false, body: "" },
  },
  {
    type: "TODO",
    label: "Yapılacaklar (To-Do)",
    hint: "İşaretlenebilir görev kutusu ([] )",
    keywords: ["todo", "gorev", "görev", "check", "yapilacak"],
    icon: ListTodo,
    defaultProps: { checked: false },
  },
  {
    type: "MATH",
    label: "Matematik Formülü (LaTeX)",
    hint: "Kesir, integral, toplam ve matris denklemleri ($$)",
    keywords: ["matematik", "math", "latex", "formul", "formül", "denklem"],
    icon: Sigma,
    defaultContent: "\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}",
  },
  {
    type: "DIAGRAM",
    label: "Akış Diyagramı (Mermaid)",
    hint: "Metinden otomatik çizilen algoritma ve sistem şeması",
    keywords: ["diyagram", "mermaid", "sema", "şema", "akis", "flowchart"],
    icon: GitBranch,
    defaultContent:
      "graph LR\n  A[PDF Kaynağı] --> B{Özet & Not}\n  B -->|Kart Üret| C((SM-2 Tekrar))",
    defaultProps: { language: "mermaid" },
  },
  {
    type: "IMAGE",
    label: "Görsel / Ekran Görüntüsü",
    hint: "Cihazdan resim seçin veya doğrudan Ctrl+V yapıştırın",
    keywords: ["resim", "gorsel", "görsel", "image", "screenshot", "ekran"],
    icon: ImageIcon,
    defaultProps: { imageWidth: "md", caption: "" },
  },
  {
    type: "WHITEBOARD",
    label: "Çizim & Beyaz Tahta",
    hint: "Fare veya tablet kalemiyle serbest şema/diyagram çizimi",
    keywords: ["cizim", "çizim", "tahta", "whiteboard", "excalidraw", "eskiz"],
    icon: PenTool,
    defaultContent: "Ders Şeması",
    defaultProps: { strokes: [] },
  },
  {
    type: "DATABASE",
    label: "Kanban & Konu Veritabanı",
    hint: "Durum ve öncelik filtreli Kanban panosu / çalışma tablosu",
    keywords: ["kanban", "veritabani", "veritabanı", "pano", "database", "proje"],
    icon: Kanban,
    defaultContent: "Konu ve Ödev Takip Panosu",
    defaultProps: {
      dbView: "kanban",
      dbItems: [
        {
          id: "item_1",
          title: "1. Ünite PDF özetini çıkar",
          status: "IN_PROGRESS",
          priority: "HIGH",
          tag: "Vize",
        },
        {
          id: "item_2",
          title: "Bilgi kartlarını çöz",
          status: "TODO",
          priority: "MEDIUM",
          tag: "Tekrar",
        },
      ],
    },
  },
  {
    type: "BULLET_ITEM",
    label: "Madde İşaretli Liste",
    hint: "Sırasız liste maddesi (- )",
    keywords: ["liste", "bullet", "madde", "ul"],
    icon: List,
  },
  {
    type: "NUMBERED_ITEM",
    label: "Numaralı Liste",
    hint: "Adım adım sıralı liste (1. )",
    keywords: ["numara", "sirali", "sıralı", "ol", "adim"],
    icon: ListOrdered,
  },
  {
    type: "CALLOUT",
    label: "Vurgu Kutusu (Callout)",
    hint: "Önemli uyarı, formül veya ipucu kutusu (! )",
    keywords: ["callout", "vurgu", "uyari", "ipucu", "not"],
    icon: Sparkles,
    defaultProps: { tone: "tip", icon: "💡" },
  },
  {
    type: "QUOTE",
    label: "Alıntı Bloğu",
    hint: "Kitap veya PDF kaynak alıntısı (> )",
    keywords: ["quote", "alinti", "alıntı"],
    icon: Quote,
  },
  {
    type: "TABLE",
    label: "Tablo",
    hint: "2 sütunlu tablolar otomatik bilgi kartı adayı olur",
    keywords: ["tablo", "table", "grid"],
    icon: TableIcon,
    defaultProps: {
      rows: [
        ["Kavram", "Açıklama"],
        ["", ""],
      ],
    },
  },
  {
    type: "CODE",
    label: "Kod Bloğu",
    hint: "Kod veya komut örneği (```)",
    keywords: ["kod", "code", "pre"],
    icon: Code2,
    defaultProps: { language: "typescript" },
  },
  {
    type: "DIVIDER",
    label: "Ayırıcı Çizgi",
    hint: "Bölümler arası yatay çizgi (---)",
    keywords: ["cizgi", "çizgi", "divider", "hr"],
    icon: Minus,
  },
];
