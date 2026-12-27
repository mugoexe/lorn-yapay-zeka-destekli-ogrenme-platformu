import type { PdfWord } from "@/server/documents/preview";
import { fold } from "@/server/documents/turkish";
const clean = (s: string) =>
  fold(s.normalize("NFKC").toLocaleLowerCase("tr")).replace(/[^\p{L}\d]/gu, "");
// Seek a unique continuous phrase, tolerating PDF whitespace, ligatures and hyphenation.
// Require the same text in the cited chunk and the rendered page.
export function locate(words: PdfWord[], quote: string, claim: string) {
  const page = words.map((w) => clean(w.text)).join(""),
    source = clean(quote);
  const tokens = claim
    .replace(/\[\d+\]/g, " ")
    .slice(0, 800)
    .split(/\s+/)
    .map(clean)
    .filter(Boolean);
  let start = -1,
    best = 0;
  for (let i = 0; i < tokens.length; i++) {
    let phrase = "";
    for (let j = i; j < tokens.length; j++) {
      phrase += tokens[j];
      if (!source.includes(phrase)) break;
      const offset = page.indexOf(phrase);
      if (offset < 0) break;
      if (phrase.length > best && phrase.length >= 9 && page.lastIndexOf(phrase) === offset) {
        start = offset;
        best = phrase.length;
      }
    }
  }
  if (start < 0) return [];
  let cursor = 0;
  return words.filter((w) => {
    const left = cursor;
    cursor += clean(w.text).length;
    return cursor > start && left < start + best;
  });
}
