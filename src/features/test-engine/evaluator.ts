export function normalizeExamText(raw: string): string {
  return raw
    .trim()
    .replace(/[.,;:!?'"“”‘’`~]/g, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR");
}

function foldTurkishDiacritics(text: string): string {
  return text
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/i̇/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u");
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (curr[j - 1] ?? 0) + 1,
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j] ?? 0;
    }
  }
  return prev[b.length] ?? 0;
}

function candidateVariants(expected: string): string[] {
  const variants = new Set<string>();
  const base = normalizeExamText(expected);
  if (base) variants.add(base);

  // Parantez dışı ve parantez içi alternatifleri destekle: "Kesinlik (Precision)"
  const outsideParens = normalizeExamText(expected.replace(/\([^)]*\)/g, ""));
  if (outsideParens.length >= 2) variants.add(outsideParens);

  const insideMatch = expected.match(/\(([^)]+)\)/);
  if (insideMatch?.[1]) {
    const inside = normalizeExamText(insideMatch[1]);
    if (inside.length >= 2) variants.add(inside);
  }

  // Uzun tanımlarda tire (" — " veya " - ") öncesi ana ifade
  const dashLead = normalizeExamText(expected.split(/\s+[—-]\s+/)[0] ?? "");
  if (dashLead.length >= 3) variants.add(dashLead);

  return Array.from(variants);
}

export interface WrittenEvalResult {
  correct: boolean;
  matchKind: "exact" | "diacritic" | "typo_tolerant" | "semantic_tokens" | "none";
}

export function evaluateWrittenAnswer(userInput: string, expectedAnswer: string): WrittenEvalResult {
  const userNorm = normalizeExamText(userInput);
  if (!userNorm) {
    return { correct: false, matchKind: "none" };
  }

  const userFolded = foldTurkishDiacritics(userNorm);
  const variants = candidateVariants(expectedAnswer);

  for (const variant of variants) {
    if (userNorm === variant) {
      return { correct: true, matchKind: "exact" };
    }
    const variantFolded = foldTurkishDiacritics(variant);
    if (userFolded === variantFolded) {
      return { correct: true, matchKind: "diacritic" };
    }

    const maxAllowedTypos = variantFolded.length >= 14 ? 2 : variantFolded.length >= 5 ? 1 : 0;
    if (maxAllowedTypos > 0) {
      const dist = levenshteinDistance(userFolded, variantFolded);
      if (dist <= maxAllowedTypos) {
        return { correct: true, matchKind: "typo_tolerant" };
      }
    }

    // Çok kelimeli açıklamalarda anahtar kelime örtüşmesi (>= %80 anlamlı kelime eşleşmesi)
    const expTokens = variantFolded.split(" ").filter((t) => t.length >= 3);
    const usrTokens = new Set(userFolded.split(" ").filter((t) => t.length >= 3));
    if (expTokens.length >= 3) {
      const matched = expTokens.filter((t) => usrTokens.has(t)).length;
      if (matched / expTokens.length >= 0.8) {
        return { correct: true, matchKind: "semantic_tokens" };
      }
    }
  }

  return { correct: false, matchKind: "none" };
}

