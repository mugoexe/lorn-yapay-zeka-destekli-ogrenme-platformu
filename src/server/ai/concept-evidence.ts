import { courseConcepts } from "./course";
import { plain, pageText, nameOf, named } from "./passage";
import { readingRows, type Answer } from "./evidence";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";

// Match a definition by its actual heading or translated subtitle, not merely
// by the number of repetitions of one word in an example or a JSON block.
export function conceptEvidence(chunks: readonly Chunk[], question: string): Answer | undefined {
  const q = " " + plain(question) + " ";
  const explain = /neden onemli|yorumla|birlikte degerlendir|iliski\w* (?:acikla|kur)|sentez/.test(
    q,
  );
  const definitions = /tanim\w* (?:kiyasla|karsilastir)|nedir/.test(q);
  if (!explain && !definitions) return;
  // A named course may also be a concept. Preserve document-specific retrieval.
  if (named(chunks, q.trim()).length >= 2) return;
  const entries = courseConcepts(chunks);
  if (!entries.length) return;
  const aliasOf = (c: Chunk) =>
    plain(pageText(c).match(/Teknik kavram\s*[•·]\s*([^\n]+)/iu)?.[1] ?? "");
  const matches = (s: string) =>
    s.length >= 2 && new RegExp(" " + s + "(?:nin|nun|in|un|yi|yu|si|su)? ").test(q);
  const picked = entries.filter((p) => matches(plain(p.title)) || matches(aliasOf(p.c)));
  const subjects = [...new Map(picked.map((p) => [plain(p.title), p])).values()].filter(
    (p) =>
      !picked.some(
        (other) =>
          plain(other.title) !== plain(p.title) &&
          (" " + plain(other.title) + " ").includes(" " + plain(p.title) + " "),
      ),
  );
  const acronyms = [...new Set(question.match(/(?<!\p{L})[A-Z]{2,8}(?!\p{L})/gu) ?? [])].filter(
    (k) => !picked.some((p) => plain(p.title) === plain(k) || aliasOf(p.c) === plain(k)),
  );
  const rows: { text: string; c: Chunk }[] = [];
  if (explain && subjects.length <= 2) {
    for (const p of subjects) {
      const detail = [p.definition, p.why].filter(Boolean).join(" ");
      rows.push({ text: "**" + p.title + "** · " + detail, c: p.c });
    }
  }
  // When a deck only illustrates an acronym, explicitly label the evidence
  // as an example. Do not turn a neighbouring entry into its definition.
  if (
    acronyms.length === 1 &&
    (!definitions || !picked.length) &&
    (/tanim\w* (?:kiyasla|karsilastir)/.test(q) ||
      q.trim() === plain(acronyms[0]!) + " nedir" ||
      explain)
  ) {
    const word = acronyms[0]!;
    const uses = chunks.flatMap((c) =>
      readingRows(c.content)
        .filter(
          (t) =>
            t.length >= 25 &&
            t.length < 220 &&
            t.includes(word) &&
            /[.]$/.test(t) &&
            !/[{}<>]|https?:|^Teknik kavram|(?:mek|mak)\.$/u.test(t),
        )
        .map((text) => ({ text, c })),
    );
    if (
      uses.some(
        ({ text }) =>
          text.startsWith(word + ",") || (text.startsWith(word + ": ") && !/örnek/i.test(text)),
      )
    )
      return;
    const ordered = uses.sort(
      (a, b) =>
        Number(rows.some((x) => x.c.sourceId === a.c.sourceId)) -
          Number(rows.some((x) => x.c.sourceId === b.c.sourceId)) ||
        a.c.pageNumber - b.c.pageNumber,
    );
    for (const use of ordered) {
      if (rows.some((r) => r.c.sourceId === use.c.sourceId)) continue;
      rows.push({
        ...use,
        text: "**" + nameOf(use.c) + " · " + word + " kullanımı** · " + use.text,
      });
      if (rows.length === 2 || (!explain && !q.includes("karsilastir"))) break;
    }
  }
  if (!rows.length || rows.length > 2) return;
  if (acronyms.length && rows.length === 1 && subjects.length && explain) return;
  const partial = acronyms.length === 1 && !picked.length;
  if (!partial && !explain) return;
  return {
    answerMarkdown:
      (partial
        ? "Seçilen bölümlerde doğrudan bir tanımı doğrulayamadım. Kaynaktaki kullanım örnekleri aşağıda.\n"
        : "") +
      rows
        .map(({ text, c }) => "- " + text.replace(/\[(\d+)\]/g, "($1)") + " [" + c.refIndex + "]")
        .join("\n"),
    usedCitationIndices: [...new Set(rows.map((x) => x.c.refIndex))],
  };
}
