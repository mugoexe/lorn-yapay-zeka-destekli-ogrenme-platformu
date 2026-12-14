import type { StudyCardItem } from "@/features/study/service";

export function normalizeStudyAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR");
}

export function isWrittenAnswerCorrect(userInput: string, expectedTerm: string): boolean {
  const cleanUser = normalizeStudyAnswer(userInput);
  if (!cleanUser) return false;

  const cleanExpected = normalizeStudyAnswer(expectedTerm);
  if (cleanUser === cleanExpected) return true;

  // Parantez içi alternatif terim desteği: örn. "Kesinlik (Precision)" -> "kesinlik" veya "precision"
  const withoutParens = normalizeStudyAnswer(expectedTerm.replace(/\([^)]*\)/g, ""));
  if (withoutParens.length >= 2 && cleanUser === withoutParens) {
    return true;
  }

  const parenMatch = expectedTerm.match(/\(([^)]+)\)/);
  if (parenMatch?.[1]) {
    const inside = normalizeStudyAnswer(parenMatch[1]);
    if (inside.length >= 2 && cleanUser === inside) {
      return true;
    }
  }

  return false;
}

export function sortCardsByWeakness(cards: readonly StudyCardItem[]): StudyCardItem[] {
  return [...cards].sort((a, b) => {
    if (a.sm2.isDue !== b.sm2.isDue) {
      return a.sm2.isDue ? -1 : 1;
    }
    if (a.sm2.repetitions !== b.sm2.repetitions) {
      return a.sm2.repetitions - b.sm2.repetitions;
    }
    return a.sm2.easeFactor - b.sm2.easeFactor;
  });
}

export function buildLearnChoices(
  target: StudyCardItem,
  allCards: readonly StudyCardItem[],
  maxChoices: number = 4,
): string[] {
  const distractors = allCards
    .filter((c) => c.id !== target.id && c.term.trim().toLowerCase() !== target.term.trim().toLowerCase())
    .map((c) => c.term);

  const uniqueDistractors = Array.from(new Set(distractors));
  for (let i = uniqueDistractors.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = uniqueDistractors[i]!;
    uniqueDistractors[i] = uniqueDistractors[j]!;
    uniqueDistractors[j] = tmp;
  }

  const options = [target.term, ...uniqueDistractors.slice(0, Math.max(0, maxChoices - 1))];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = options[i]!;
    options[i] = options[j]!;
    options[j] = tmp;
  }
  return options;
}

