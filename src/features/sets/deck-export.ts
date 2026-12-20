export interface ExportableCardItem {
  term: string;
  definition: string;
  hint?: string | null;
}

function cleanSingleLineTabField(text: string): string {
  return text.replace(/[\t\r\n]+/g, " ").trim();
}

function escapeCsvField(text: string): string {
  const normalized = text.replace(/\r?\n/g, " ").trim();
  if (/[",\n;]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function formatDeckAsAnkiTxt(
  deckTitle: string,
  cards: readonly ExportableCardItem[],
): string {
  const safeDeck = cleanSingleLineTabField(deckTitle) || "LORN Çalışma Seti";
  const header = [
    "#separator:tab",
    "#html:false",
    `#deck:${safeDeck}`,
    "#tags:LORN",
  ];

  const rows = cards.map((card) => {
    const term = cleanSingleLineTabField(card.term);
    const def = cleanSingleLineTabField(card.definition);
    const hint = cleanSingleLineTabField(card.hint ?? "");
    return hint ? `${term}\t${def} (İpucu: ${hint})` : `${term}\t${def}`;
  });

  return [...header, ...rows].join("\n");
}

export function formatDeckAsQuizletTsv(cards: readonly ExportableCardItem[]): string {
  return cards
    .map(
      (c) =>
        `${cleanSingleLineTabField(c.term)}\t${cleanSingleLineTabField(c.definition)}`,
    )
    .join("\n");
}

export function formatDeckAsCsv(cards: readonly ExportableCardItem[]): string {
  const lines = ["terim,tanım,ipucu"];
  for (const card of cards) {
    lines.push(
      [
        escapeCsvField(card.term),
        escapeCsvField(card.definition),
        escapeCsvField(card.hint ?? ""),
      ].join(","),
    );
  }
  return lines.join("\n");
}

export function formatDeckAsPortableJson(
  deckTitle: string,
  description: string | null,
  cards: readonly ExportableCardItem[],
): string {
  return JSON.stringify(
    {
      format: "lorn-deck-v2",
      exportedAt: new Date().toISOString(),
      title: deckTitle,
      description: description ?? "",
      cardCount: cards.length,
      cards: cards.map((c, idx) => ({
        position: idx + 1,
        term: c.term,
        definition: c.definition,
        hint: c.hint ?? "",
      })),
    },
    null,
    2,
  );
}

