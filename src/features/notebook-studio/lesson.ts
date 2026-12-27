import { fold } from "@/server/documents/turkish";
export type Level = "auto" | "basic" | "exam" | "advanced";
export function lesson(quote: string, level: Level, missed: string[]) {
  const tokens = quote.match(/[\p{L}\p{N}]+(?:[,.]\d+)?/gu) ?? [];
  const related = missed.find((term) =>
    tokens.some(
      (t) =>
        t.length >= 4 &&
        fold(term.toLocaleLowerCase("tr"))
          .split(/\s+/)
          .includes(fold(t.toLocaleLowerCase("tr"))),
    ),
  );
  const selected = level === "auto" ? (related ? "basic" : "exam") : level;
  const choices = tokens.filter((t) => t.length >= 4 || /^\d/.test(t));
  const answer =
    choices.find((t) => related?.toLocaleLowerCase("tr").includes(t.toLocaleLowerCase("tr"))) ??
    choices.find((t) => /^\d/.test(t)) ??
    choices.sort((a, b) => b.length - a.length)[0] ??
    tokens[0];
  const guide = {
    basic: "Temel · Kavramı kısa adımlarla açıkla.",
    exam: "Sınav · Anahtar koşulu ve olası karışıklığı vurgula.",
    advanced: "İleri · Varsayımı ve alternatif durumu sorgula.",
  }[selected];
  const quiz = answer ? quote.split(answer).join("____") : null;
  return { guide, answer, quiz, related, selected };
}
