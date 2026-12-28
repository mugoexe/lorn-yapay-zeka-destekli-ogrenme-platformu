import type { NoteBlockProps, NoteBlockType } from "./schemas";

export interface ParsedBlockDraft {
  type: NoteBlockType;
  content: string;
  props: NoteBlockProps;
  linkedSetId?: string | null;
}

export interface FlashcardCandidate {
  term: string;
  definition: string;
  hint?: string;
  originType: "toggle" | "pair" | "cloze" | "table";
}

function cleanInlineText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r/g, "")
    .trim();
}

function stripMarkdownDecorators(raw: string): string {
  return raw
    .replace(/^\*\*|\*\*$/g, "")
    .replace(/^__|__$/g, "")
    .replace(/^`|`$/g, "")
    .trim();
}

function isMarkdownTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed
    .split("|")
    .slice(0, 12)
    .map((cell) => cell.trim().slice(0, 1_000));
}

/**
 * Markdown metnini (Kaynak Defteri özeti veya dışa aktarılmış Notion .md dosyası)
 * yapılandırılmış Notion bloklarına dönüştürür.
 */
export function parseMarkdownToBlockDrafts(markdown: string): ParsedBlockDraft[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ParsedBlockDraft[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();

    if (trimmed.length === 0) {
      i += 1;
      continue;
    }

    // HTML <details><summary>...</summary>...</details> -> TOGGLE bloğu (tam sadakatli geri okuma)
    if (/^<details>\s*$/i.test(trimmed)) {
      i += 1;
      let toggleTitle = "Açılır Başlık";
      const bodyLines: string[] = [];
      let foundSummary = false;
      while (i < lines.length && !/^<\/details>\s*$/i.test((lines[i] ?? "").trim())) {
        const cur = (lines[i] ?? "").trim();
        const sumMatch = /^<summary>([\s\S]*?)<\/summary>$/i.exec(cur);
        if (!foundSummary && sumMatch) {
          toggleTitle = cleanInlineText(sumMatch[1] ?? "") || toggleTitle;
          foundSummary = true;
        } else {
          bodyLines.push(lines[i] ?? "");
        }
        i += 1;
      }
      if (i < lines.length) i += 1; // </details> satırını atla
      blocks.push({
        type: "TOGGLE",
        content: toggleTitle,
        props: {
          collapsed: false,
          body: cleanInlineText(bodyLines.join("\n")).slice(0, 12_000),
        },
      });
      continue;
    }

    // Çitli kod bloğu veya Mermaid diyagram bloğu (```lang ... ```)
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim().slice(0, 32) || "text";
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      if (language.toLowerCase() === "mermaid") {
        blocks.push({
          type: "DIAGRAM",
          content: codeLines.join("\n").slice(0, 20_000),
          props: { language: "mermaid" },
        });
      } else {
        blocks.push({
          type: "CODE",
          content: codeLines.join("\n").slice(0, 20_000),
          props: { language },
        });
      }
      continue;
    }

    // Matematik bloğu ($$ ... $$)
    if (trimmed.startsWith("$$")) {
      if (trimmed.length > 4 && trimmed.endsWith("$$")) {
        blocks.push({
          type: "MATH",
          content: cleanInlineText(trimmed.slice(2, -2)),
          props: {},
        });
        i += 1;
        continue;
      }
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().endsWith("$$")) {
        mathLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) {
        const closingRest = (lines[i] ?? "").trim().replace(/\$\$$/, "").trim();
        if (closingRest) mathLines.push(closingRest);
        i += 1;
      }
      blocks.push({
        type: "MATH",
        content: cleanInlineText(mathLines.join("\n")),
        props: {},
      });
      continue;
    }

    // Yerel görsel bloğu: ![alt](/api/notes/media/<mediaFile>)
    const imgMatch = /^!\[([^\]]*)\]\(\/api\/notes\/media\/([a-f0-9-]{20,64}\.(?:png|jpg|webp|gif))\)$/i.exec(
      trimmed,
    );
    if (imgMatch) {
      blocks.push({
        type: "IMAGE",
        content: cleanInlineText(imgMatch[1] ?? ""),
        props: {
          mediaFile: (imgMatch[2] ?? "").toLowerCase(),
          caption: cleanInlineText(imgMatch[1] ?? ""),
          imageWidth: "md",
        },
      });
      i += 1;
      continue;
    }

    // Markdown tablosu
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isMarkdownTableSeparator(lines[i + 1] ?? "")
    ) {
      const rows: string[][] = [splitMarkdownTableRow(trimmed)];
      i += 2; // Başlık ve ayırıcı satırı geç
      while (
        i < lines.length &&
        (lines[i] ?? "").trim().includes("|") &&
        rows.length < 60
      ) {
        rows.push(splitMarkdownTableRow(lines[i] ?? ""));
        i += 1;
      }
      const colCount = Math.max(2, ...rows.map((r) => r.length));
      const normalizedRows = rows.map((r) => {
        const padded = [...r];
        while (padded.length < colCount && padded.length < 12) padded.push("");
        return padded.slice(0, 12);
      });
      blocks.push({
        type: "TABLE",
        content: normalizedRows[0]?.join(" • ") ?? "Tablo",
        props: { rows: normalizedRows },
      });
      continue;
    }

    // Yatay ayırıcı
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "DIVIDER", content: "", props: {} });
      i += 1;
      continue;
    }

    // Başlıklar
    if (trimmed.startsWith("### ")) {
      blocks.push({
        type: "HEADING_3",
        content: cleanInlineText(trimmed.slice(4)),
        props: {},
      });
      i += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push({
        type: "HEADING_2",
        content: cleanInlineText(trimmed.slice(3)),
        props: {},
      });
      i += 1;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push({
        type: "HEADING_1",
        content: cleanInlineText(trimmed.slice(2)),
        props: {},
      });
      i += 1;
      continue;
    }

    // Yapılacaklar listesi (- [ ] veya - [x])
    const todoMatch = /^[-*]\s+\[([ xX])\]\s+(.+)$/.exec(trimmed);
    if (todoMatch) {
      blocks.push({
        type: "TODO",
        content: cleanInlineText(todoMatch[2] ?? ""),
        props: { checked: (todoMatch[1] ?? "").toLowerCase() === "x" },
      });
      i += 1;
      continue;
    }

    // Madde işaretli liste
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      blocks.push({
        type: "BULLET_ITEM",
        content: cleanInlineText(bulletMatch[1] ?? ""),
        props: {},
      });
      i += 1;
      continue;
    }

    // Numaralı liste
    const numberedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (numberedMatch) {
      blocks.push({
        type: "NUMBERED_ITEM",
        content: cleanInlineText(numberedMatch[1] ?? ""),
        props: {},
      });
      i += 1;
      continue;
    }

    // Alıntı veya Vurgu kutusu (> [!NOTE] veya > metin)
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const joined = cleanInlineText(quoteLines.join("\n"));
      const calloutHeader = /^\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*(.*)$/i.exec(
        quoteLines[0] ?? "",
      );
      if (calloutHeader) {
        const tag = (calloutHeader[1] ?? "NOTE").toUpperCase();
        const restBody = [calloutHeader[2] ?? "", ...quoteLines.slice(1)]
          .filter(Boolean)
          .join("\n")
          .trim();
        blocks.push({
          type: "CALLOUT",
          content: restBody || joined,
          props: {
            tone: tag === "WARNING" ? "warn" : tag === "TIP" ? "tip" : "info",
            icon: tag === "WARNING" ? "⚠️" : tag === "TIP" ? "💡" : "📌",
          },
        });
      } else {
        blocks.push({
          type: "QUOTE",
          content: joined,
          props: {},
        });
      }
      continue;
    }

    // Normal paragraf
    blocks.push({
      type: "PARAGRAPH",
      content: cleanInlineText(trimmed),
      props: {},
    });
    i += 1;
  }

  if (blocks.length === 0) {
    blocks.push({ type: "PARAGRAPH", content: "", props: {} });
  }

  return blocks.slice(0, 400);
}

/**
 * Bir not sayfasını ve bloklarını taşınabilir Notion/GitHub uyumlu Markdown'a çevirir.
 */
export function serializeBlocksToMarkdown(
  pageTitle: string,
  pageIcon: string,
  blocks: ReadonlyArray<{
    type: string;
    content: string;
    props: NoteBlockProps;
  }>,
): string {
  const out: string[] = [`# ${pageIcon ? `${pageIcon} ` : ""}${pageTitle}`, ""];
  let numberedIndex = 1;

  for (const block of blocks) {
    if (block.type !== "NUMBERED_ITEM") {
      numberedIndex = 1;
    }

    switch (block.type) {
      case "HEADING_1":
        out.push(`# ${block.content}`, "");
        break;
      case "HEADING_2":
        out.push(`## ${block.content}`, "");
        break;
      case "HEADING_3":
        out.push(`### ${block.content}`, "");
        break;
      case "TODO":
        out.push(`- [${block.props.checked ? "x" : " "}] ${block.content}`);
        break;
      case "BULLET_ITEM":
        out.push(`- ${block.content}`);
        break;
      case "NUMBERED_ITEM":
        out.push(`${numberedIndex}. ${block.content}`);
        numberedIndex += 1;
        break;
      case "TOGGLE":
        out.push(`<details>`, `<summary>${block.content}</summary>`, "");
        if (block.props.body) {
          out.push(block.props.body, "");
        }
        out.push(`</details>`, "");
        break;
      case "CALLOUT": {
        const icon = block.props.icon ?? "💡";
        out.push(`> ${icon} ${block.content.replace(/\n/g, "\n> ")}`, "");
        break;
      }
      case "QUOTE": {
        const srcSuffix = block.props.sourceTitle
          ? ` — *(${block.props.sourceTitle}${block.props.pageNumber ? `, s. ${block.props.pageNumber}` : ""})*`
          : "";
        out.push(`> ${block.content.replace(/\n/g, "\n> ")}${srcSuffix}`, "");
        break;
      }
      case "CODE":
        out.push(
          `\`\`\`${block.props.language ?? "text"}`,
          block.content,
          "```",
          "",
        );
        break;
      case "TABLE": {
        const rows = block.props.rows ?? [];
        if (rows.length > 0) {
          const header = rows[0]!;
          out.push(`| ${header.join(" | ")} |`);
          out.push(`| ${header.map(() => "---").join(" | ")} |`);
          for (const row of rows.slice(1)) {
            out.push(`| ${row.join(" | ")} |`);
          }
          out.push("");
        }
        break;
      }
      case "DIVIDER":
        out.push("---", "");
        break;
      case "MATH":
        out.push("$$", block.content, "$$", "");
        break;
      case "DIAGRAM":
        out.push("```mermaid", block.content, "```", "");
        break;
      case "IMAGE":
        if (block.props.mediaFile) {
          out.push(
            `![${block.props.caption ?? block.content ?? ""}](/api/notes/media/${block.props.mediaFile})`,
            "",
          );
        }
        break;
      case "WHITEBOARD":
        out.push(
          `> 🎨 **Çizim / Beyaz Tahta:** ${block.content || `${block.props.strokes?.length ?? 0} çizim öğesi`}`,
          "",
        );
        break;
      case "DATABASE": {
        const items = block.props.dbItems ?? [];
        if (items.length > 0) {
          out.push(
            "| Görev / Konu | Durum | Öncelik | Etiket |",
            "| --- | --- | --- | --- |",
          );
          for (const it of items) {
            out.push(
              `| ${it.title} | ${it.status} | ${it.priority} | ${it.tag ?? ""} |`,
            );
          }
          out.push("");
        }
        break;
      }
      case "STUDY_SET_EMBED":
        out.push(
          `> 🎯 **Bilgi Kartı Seti:** ${block.props.setTitle ?? (block.content || "Gömülü Çalışma Seti")}`,
          "",
        );
        break;
      default:
        if (block.content.trim().length > 0) {
          out.push(block.content, "");
        }
        break;
    }
  }

  return out.join("\n").trim() + "\n";
}

/**
 * Not sayfasındaki bloklardan otomatik bilgi kartı adayları çıkarır:
 * 1) TOGGLE blokları -> Başlık = Terim/Soru, Gizli Gövde = Tanım/Cevap
 * 2) `Terim :: Tanım` veya `**Terim**: Tanım` ifadeleri
 * 3) `{{boşluk}}` (Cloze Deletion) içeren cümleler
 * 4) 2+ sütunlu TABLE satırları (ilk satır başlık kabul edilerek 1. sütun = Terim, 2. sütun = Tanım)
 */
export function extractFlashcardCandidatesFromBlocks(
  blocks: ReadonlyArray<{
    type: string;
    content: string;
    props: NoteBlockProps;
  }>,
): FlashcardCandidate[] {
  const candidates: FlashcardCandidate[] = [];
  const seen = new Set<string>();

  function pushUnique(candidate: FlashcardCandidate) {
    const term = candidate.term.trim().slice(0, 500);
    const definition = candidate.definition.trim().slice(0, 2_000);
    if (term.length < 2 || definition.length < 2) return;
    const dedupeKey = `${term.toLocaleLowerCase("tr-TR")}::${definition.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    candidates.push({
      ...candidate,
      term,
      definition,
    });
  }

  for (const block of blocks) {
    if (candidates.length >= 200) break;

    // 1. Toggle blokları doğrudan Soru -> Cevap kartıdır
    if (block.type === "TOGGLE") {
      const term = stripMarkdownDecorators(block.content);
      const body = (block.props.body ?? "").trim();
      if (term && body) {
        pushUnique({
          term,
          definition: body,
          originType: "toggle",
        });
      }
      continue;
    }

    // 2. Tablo satırları (başlık satırını atla)
    if (block.type === "TABLE" && Array.isArray(block.props.rows)) {
      const rows = block.props.rows;
      for (const row of rows.slice(1)) {
        const col0 = stripMarkdownDecorators(row[0] ?? "");
        const col1 = (row[1] ?? "").trim();
        if (col0 && col1) {
          pushUnique({
            term: col0,
            definition: col1,
            originType: "table",
          });
        }
      }
      continue;
    }

    const text = block.content.trim();
    if (!text) continue;

    // 3. {{gizli kavram}} Cloze boşluk doldurma
    const clozeRegex = /\{\{([^{}\n]{2,120})\}\}/g;
    let clozeMatch: RegExpExecArray | null;
    let foundCloze = false;
    while ((clozeMatch = clozeRegex.exec(text)) !== null) {
      foundCloze = true;
      const answer = (clozeMatch[1] ?? "").trim();
      const question = text
        .replace(clozeMatch[0], "[ ... ]")
        .replace(/\{\{([^{}\n]+)\}\}/g, "$1");
      pushUnique({
        term: question,
        definition: answer,
        hint: "Boşluk doldurma",
        originType: "cloze",
      });
    }
    if (foundCloze) continue;

    // 4. `Terim :: Tanım` veya `**Terim**: Tanım` ya da liste içinde `Terim — Tanım`
    const doubleColonIdx = text.indexOf("::");
    if (doubleColonIdx > 1) {
      const left = stripMarkdownDecorators(text.slice(0, doubleColonIdx));
      const right = text.slice(doubleColonIdx + 2).trim();
      pushUnique({ term: left, definition: right, originType: "pair" });
      continue;
    }

    const boldColonMatch = /^\*\*([^*]{2,120})\*\*\s*[:—–-]\s+(.{3,})$/.exec(text);
    if (boldColonMatch) {
      pushUnique({
        term: (boldColonMatch[1] ?? "").trim(),
        definition: (boldColonMatch[2] ?? "").trim(),
        originType: "pair",
      });
      continue;
    }

    if (block.type === "BULLET_ITEM" || block.type === "NUMBERED_ITEM") {
      const dashMatch = /^([^:—–\n]{2,90})\s+(?:—|–|:)\s+(.{4,})$/.exec(text);
      if (dashMatch) {
        pushUnique({
          term: stripMarkdownDecorators(dashMatch[1] ?? ""),
          definition: (dashMatch[2] ?? "").trim(),
          originType: "pair",
        });
      }
    }
  }

  return candidates;
}
