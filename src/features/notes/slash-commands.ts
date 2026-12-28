import type * as React from "react";
import {
  ChevronRight,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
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
  defaultProps?: NoteBlockProps;
}

export const SLASH_COMMANDS: SlashCommandOption[] = [
  {
    type: "PARAGRAPH",
    label: "Metin Paragrafı",
    hint: "Düz ders notu veya Kavram :: Tanım satırı",
    keywords: ["metin", "text", "p", "paragraf"],
    icon: List,
  },
  {
    type: "HEADING_1",
    label: "Başlık 1",
    hint: "Ana bölüm başlığı (# )",
    keywords: ["h1", "baslik", "başlık", "1"],
    icon: Heading1,
  },
  {
    type: "HEADING_2",
    label: "Başlık 2",
    hint: "Alt konu başlığı (## )",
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
    type: "TODO",
    label: "Yapılacaklar (To-Do)",
    hint: "İşaretlenebilir görev kutusu ([] )",
    keywords: ["todo", "gorev", "görev", "check", "yapilacak"],
    icon: ListTodo,
    defaultProps: { checked: false },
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
