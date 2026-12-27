import { sanitizeUntrustedChunkText, type PromptChunkContext as Chunk } from "./prompts/notebook";
import { fold } from "../documents/turkish";

export const plain = (s: string) =>
  fold(s.toLocaleLowerCase("tr"))
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const nameOf = (c: Chunk) =>
  sanitizeUntrustedChunkText(c.sourceTitle)
    .replace(/\.pdf$/i, "")
    .replace(/\[(\d+)\]/g, "($1)");
export function named(chunks: readonly Chunk[], q: string) {
  return [...new Map(chunks.map((c) => [c.sourceId, c])).values()]
    .filter((c) => {
      const name = plain(nameOf(c));
      return (
        (name.length >= 2 && (" " + q + " ").includes(" " + name + " ")) ||
        (name.length >= 4 &&
          q
            .split(" ")
            .some((w) => w.startsWith(name) && /^(de|da|te|ta)(ki)?$/.test(w.slice(name.length))))
      );
    })
    .sort((a, b) => nameOf(a).localeCompare(nameOf(b), "tr"));
}
export function pageText(c: Chunk) {
  return sanitizeUntrustedChunkText(c.content)
    .normalize("NFKC")
    .replace(/(?:^|\n)(?:[^\n|]{0,80}\s\/\s[^\n|]{1,60}\s+|(?:Sayfa\s+)?)[0-9]+\s*\/\s*\d+$/iu, "")
    .replace(/\n[A-Z]{2,}\d+\s*[•·][^\n]+\d+$/u, "")
    .trim();
}
// Group only within a single verified chunk. Keep headings, numbers and table rows separate.
export function sentences(c: Chunk) {
  return pageText(c)
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s && !s.includes("|") && !/^\d+$/.test(s))
    .reduce<string[]>((lines, s) => {
      const last = lines.at(-1);
      if (
        last &&
        !/[.!?:]$/.test(last) &&
        (/\b(?:adi|tarihi|ise|ve|bir|icin|olan)$/.test(plain(last)) ||
          /^\p{Ll}/u.test(s) ||
          (/^\d+ /.test(s) && last.length > 30)) &&
        !/^\d+[.)]/.test(last)
      ) {
        lines[lines.length - 1] = last + " " + s;
      } else lines.push(s);
      return lines;
    }, [])
    .flatMap((s) => s.split(/(?<=[.!?])\s+(?=\p{Lu})/u));
}
export function roots(s: string) {
  return [
    ...new Set(
      plain(s)
        .split(" ")
        .filter(
          (w) =>
            w.length >= 3 &&
            !/^(?:hangi\w*|icin|kac\w*|neden|belge\w*|ders\w*|gore|kadar|olan|nedir|kim|ayrica|sira\w*|sonra|ortak|karsi\w*|zaman|soruyu|notlar\w*|ile|say|gerek\w*)$/.test(
              w,
            ),
        )
        .map((w) => w.slice(0, 4)),
    ),
  ];
}
export function matches(s: string, terms: string[]) {
  const words = plain(s).split(" ");
  return terms.filter((t) => words.some((w) => w.startsWith(t))).length;
}
