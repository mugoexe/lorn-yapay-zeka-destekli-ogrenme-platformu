import { bulkImportInputSchema, type FlashcardDraft } from "@/features/library/schemas";

export interface BulkImportResult {
  cards: FlashcardDraft[];
  skippedLines: number[];
}

function splitCsvLine(line: string, separator: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && line.slice(i, i + separator.length) === separator) {
      fields.push(current.trim());
      current = "";
      i += separator.length - 1;
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function detectLineSeparator(line: string, mode: "auto" | "tab" | "comma" | "semicolon" | "dash"): string {
  if (mode === "tab") return "\t";
  if (mode === "comma") return ",";
  if (mode === "semicolon") return ";";
  if (mode === "dash") return " - ";

  if (line.includes("\t")) return "\t";
  if (line.includes(";")) return ";";
  if (line.includes(" - ")) return " - ";
  return ",";
}

export function parseBulkCards(rawInput: unknown): BulkImportResult {
  const parsed = bulkImportInputSchema.parse(rawInput);
  const lines = parsed.rawText.split(/\r?\n/);

  const cards: FlashcardDraft[] = [];
  const skippedLines: number[] = [];
  let effectiveDelimiter = parsed.delimiter;
  let sawFirstDataRow = false;

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      return;
    }

    // Anki deste başlık direktiflerini (#separator:tab, #html:false, #deck:..., #tags:...) tanı ve atla
    if (trimmed.startsWith("#")) {
      const sepDirective = trimmed.match(/^#separator\s*:\s*(\w+)/i)?.[1]?.toLowerCase();
      if (sepDirective === "tab") effectiveDelimiter = "tab";
      else if (sepDirective === "comma") effectiveDelimiter = "comma";
      else if (sepDirective === "semicolon") effectiveDelimiter = "semicolon";
      if (/^#(separator|html|deck|tags|columns|notetype|guid)/i.test(trimmed)) {
        return;
      }
    }

    const sep = detectLineSeparator(trimmed, effectiveDelimiter);
    const parts = splitCsvLine(trimmed, sep);

    // İlk veri satırında isteğe bağlı CSV başlığını ("term,definition" / "terim,tanım") atla
    if (
      !sawFirstDataRow &&
      parts.length >= 2 &&
      /^(term|terim|front|ön)$/i.test(parts[0] ?? "") &&
      /^(definition|tan[ıi]m|back|arka)$/i.test(parts[1] ?? "")
    ) {
      sawFirstDataRow = true;
      return;
    }
    sawFirstDataRow = true;

    const term = (parts[0] ?? "").trim();
    const definition = (parts[1] ?? "").trim();
    const hint = (parts[2] ?? "").trim();

    if (!term || !definition) {
      skippedLines.push(index + 1);
      return;
    }

    cards.push({
      term: term.slice(0, 500),
      definition: definition.slice(0, 1500),
      hint: hint.slice(0, 300),
    });
  });

  return { cards, skippedLines };
}

