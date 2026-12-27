import { fold, words, lexicalMatches } from "../documents/turkish";
import {
  sanitizeUntrustedChunkText as clean,
  type PromptChunkContext as Passage,
} from "./prompts/notebook";
export type Answer = { answerMarkdown: string; usedCitationIndices: number[] };
export const missing: Answer = {
  answerMarkdown:
    "Seçili kaynaklarda bu soru için yeterli kanıt bulunamadı. Kaynak seçimini kontrol edin veya soruyu ayrıntılandırın.",
  usedCitationIndices: [],
};
const normalize = (s: string) => fold(s.toLocaleLowerCase("tr"));
const sentences = (s: string) => [
  ...new Set(
    clean(s)
      .split(/(?<=[.!?])\s+|\n+/)
      .map((t) => t.trim())
      .filter(Boolean),
  ),
];
const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)?/g) ?? [];
const tag = (p: Passage) => "[" + p.refIndex + "]";
const plain = (s: string) => s.replace(/\[(\d+)\]/g, "($1)");
const questionTerms = (q: string) =>
  words(normalize(q)).filter(
    (w) =>
      ![
        "kac",
        "hangi",
        "nasil",
        "nerede",
        "zaman",
        "vardir",
        "vardi",
        "toplam",
        "icin",
        "gore",
        "iki",
        "var",
        "yil",
        "yilda",
        "nedir",
        "ise",
        "yarar",
        "yapar",
        "neye",
      ].includes(w),
  );
// Recombine PDF line wraps within one chunk without crossing paragraphs or list items.
export function readingRows(content: string) {
  const blocks: string[] = [];
  for (const line of clean(content).split(/\r?\n/)) {
    const text = line.replace(/^[\p{Co}◦▪•\s]+/gu, "").trim();
    if (!text) {
      blocks.push("");
      continue;
    }
    const prev = blocks.at(-1) ?? "";
    const newItem = /^\s*(?:[\p{Co}◦▪•]|\d+[.)-]\s)/u.test(line);
    if (
      !newItem &&
      prev &&
      prev.length < 650 &&
      !/[.!?:]$/.test(prev) &&
      (/^[\p{Ll}]/u.test(text) ||
        (/^(?:\d+)(?:[,.]|\s)/.test(text) && /[\p{L}=-]$/u.test(prev)) ||
        /[,;-]$/.test(prev)) &&
      !/^[\p{Lu}\s\d]+$/u.test(prev)
    ) {
      blocks[blocks.length - 1] = prev + (/-$/u.test(prev) ? "" : " ") + text;
    } else blocks.push(text);
  }
  return [...new Set(blocks.flatMap((x) => sentences(x)).filter((x) => /\p{L}/u.test(x)))];
}

const quantity = (q: string) =>
  /\bkac(?:tir|ti|ta|inci|iydi)?\b|ne kadar|hangi yil|ne zaman/.test(q);
function relevantValue(text: string, question: string) {
  const q = normalize(question),
    row = normalize(text);
  if (/\bdog(?:um|du|mustur)/.test(q) && !/\bdog(?:um|du|mustur|an\b)/.test(row)) return false;
  if (/\b(?:hangi yil|yili\b|kac yilinda|dogum tarihi)/.test(q) && !/\b\d{3,4}\b/.test(row))
    return false;
  if (!quantity(q)) return true;
  // A numbered example or year copied from the question is not itself a value.
  const known = numbers(q);
  if (!numbers(row).some((n) => !known.includes(n))) return false;
  const numbered = q.match(/\b([a-z]{3,})\s+(\d+)\b/);
  if (numbered && !new RegExp("\\b" + numbered[1] + "\\s+" + numbered[2] + "\\b").test(row))
    return false;
  for (const term of [
    "en dusuk",
    "en yuksek",
    "ortalama",
    "yuzde",
    "ranj",
    "tutar",
    "ucret",
    "tarih",
    "telefon",
    "kontenjan",
  ]) {
    if (q.includes(term) && !row.includes(term) && !(term === "yuzde" && row.includes("%")))
      return false;
  }
  return true;
}
const termMatch = (text: string, term: string) =>
  lexicalMatches(text, term) > 0 ||
  (term.length >= 5 &&
    words(normalize(text)).some(
      (w) =>
        w.length >= 4 &&
        term.startsWith(w) &&
        /^(?:ler|lar|de|da|te|ta|in|un|nin|nun|ni|nu|yi|yu|i|u|si|su)$/.test(term.slice(w.length)),
    ));
export function focus(passages: readonly Passage[], question: string) {
  const keys = [...new Set(questionTerms(question))];
  const q = normalize(question);
  const subject = q.match(/\b(?:nasil bir|hangi)\s+([a-z]{4,})/)?.[1];
  const numbered = q.match(/\b([a-z]{3,})\s+\d+\b/)?.[0];
  return passages
    .map((p) => {
      const rows = (question ? readingRows(p.content) : sentences(p.content))
        .map((text, i) => {
          const hits = keys.filter((k) => termMatch(text, k)).length;
          const label = text.match(/^([^:]{2,65}):\s+\S/);
          const definition =
            label && !/\d/.test(label[1]!) && keys.some((k) => termMatch(label[1]!, k));
          const heading =
            text.length < 100 &&
            ((!/[.!,?=:]/.test(text) && words(text).length <= 5) || /^[\p{Lu}\s]+$/u.test(text));
          const useful = /[.!]$/.test(text) || text.length >= 45;
          const score = question
            ? hits * 4 +
              Number(!!subject && termMatch(text, subject)) * 9 +
              Number(!!numbered && normalize(text).includes(numbered)) * 10 +
              Number(!!definition) * 5 +
              Number(useful) * 2 -
              Number(heading) * 9 +
              Number(quantity(q) && numbers(text).length > 0) * 2
            : Number(text.length >= 28) +
              Number(/[0-9=]|tanım|sonuç|önemli|neden|olarak|denir|dır\b|dir\b/i.test(text)) +
              Number(i === 0) * 0.3;
          return { text, i, score, hits, definition };
        })
        .sort((a, b) => b.score - a.score);
      const selected = rows.slice(0, question ? 3 : 2).sort((a, b) => a.i - b.i);
      const raw = clean(p.content);
      const top = rows[0];
      const fields =
        top?.definition && /fark|karsilastir|arasindaki/.test(q)
          ? rows.filter((r) => r.definition).slice(0, 3)
          : [];
      const best = fields.length > 1 ? fields.map((r) => r.text).join(" ") : (top?.text ?? "");
      const anchor = top?.text.split(/\s+/).slice(0, 4).join(" ") ?? "";
      const location = raw.indexOf(anchor);
      const start = location >= 0 ? location : raw.indexOf(anchor.split(" ")[0]!);
      const offset = Math.max(0, Math.min(raw.length - 360, start - 30));
      return {
        ...p,
        excerpt: raw.slice(offset, offset + 360),
        content: selected.map((r) => r.text).join(" "),
        hits: fields.length > 1 ? keys.filter((k) => termMatch(best, k)).length : (top?.hits ?? 0),
        best,
        score: top?.score ?? 0,
      };
    })
    .filter((p) => p.content);
}
export function answerFromText(passages: ReturnType<typeof focus>, question: string): Answer {
  const q = normalize(question);
  const matches = passages
    .filter((p) => p.hits > 0 && relevantValue(p.best, question))
    .sort((a, b) => b.score - a.score);
  const first = matches[0];
  if (!first) return missing;
  if (
    /\bkim(?:dir)?\b/.test(q) &&
    !/\bkim\s+[a-z]{3,}/.test(q) &&
    !/(?:\p{Lu}\p{Ll}{1,}\s+\p{Lu}\p{Ll}{1,}|[:—]\s*\p{Lu}\p{Ll}+)/u.test(first.best)
  )
    return missing;
  if (/\b(?:e[- ]?posta|mail)\b/.test(q) && !/\S+@\S+/.test(first.best)) return missing;
  if (/\b(?:telefon|numarasi)\b/.test(q) && !/\d/.test(first.best)) return missing;
  if (/^(?:[\p{Lu}\s]+)$/u.test(first.best) || first.best.endsWith("?")) return missing;
  if (/\b(?:nedir|ne demek)\b/.test(q)) {
    const topic = q.split(/\b(?:nedir|ne demek)\b/)[0]!.trim();
    if (normalize(first.best).replace(/[.?!:]+$/, "") === topic) return missing;
    const labels = questionTerms(topic);
    if (labels.length > 1 && !labels.every((t) => termMatch(first.best, t)) && first.hits < 2)
      return missing;
  }
  if (
    !/\btoplam\b/.test(q) &&
    /\b(?:hangi|kac\w*|kim|ne zaman)\b/.test(q) &&
    questionTerms(question).length >= 3 &&
    first.hits < 2
  )
    return missing;
  // A shared noun does not identify the person responsible for an action.
  const action = q.match(/\bkim\s+([a-z]{3,})/)?.[1];
  if (action && !lexicalMatches(first.best, action)) return missing;
  if (
    /hangi yil|ne zaman|kac yilinda|tarihinde/.test(q) &&
    !/(?:^|\D)\d{3,4}(?!\d)/.test(first.best)
  )
    return missing;
  if (/\bkac\b/.test(q) && !numbers(first.best).length) return missing;
  if (/\btoplam\b/.test(q)) {
    const unit = question.toLocaleLowerCase("tr").match(/ka[çc]\s+([a-zçğıöşü]{2,})/)?.[1];
    if (!unit || !/^[a-z]+$/.test(normalize(unit))) return missing;
    const pattern = new RegExp("(?:^|\\s)([0-9]{1,8})\\s+" + normalize(unit) + "(?![a-z])", "g");
    const evidence = matches
      .flatMap((p) => sentences(p.content).map((s) => ({ p, s: normalize(s) })))
      .filter(({ s }) => !s.includes("toplam") && new RegExp(pattern).test(s));
    const unique = [...new Map(evidence.map((e) => [e.s, e])).values()];
    const values = unique.flatMap(({ s }) => Array.from(s.matchAll(pattern), (m) => Number(m[1])));
    if (
      values.length < 2 ||
      values.length > 10 ||
      unique.some(({ s }) => /eksil|azal|kalan|harca|kaybet|cikar|kadar/.test(s))
    )
      return missing;
    const refs = [...new Set(unique.map((x) => x.p.refIndex))];
    return {
      answerMarkdown:
        "Kaynakta bulunan değerlerin toplamı **" +
        values.join(" + ") +
        " = " +
        values.reduce((a, b) => a + b, 0) +
        " " +
        unit +
        "** " +
        refs.map((n) => "[" + n + "]").join(" "),
      usedCitationIndices: refs,
    };
  }
  return {
    answerMarkdown:
      plain(first.best.replace(/^\d+[-)]\s+/, "").replace(/[:,;]$/, ".")) + " " + tag(first),
    usedCitationIndices: [first.refIndex],
  };
}
export function sections(passages: readonly Passage[]): Answer {
  const lines = ["### Bölüm özeti"];
  if (passages.some((p) => p.sampled))
    lines.push(
      "Uzun içerikten seçilen 24 bölüm veya metin parçası özetlendi. Ayrıntılar için kaynak sayfalarını inceleyin.",
    );
  const used: number[] = [];
  let last = "";
  const seen = new Set<string>();
  for (const p of passages) {
    const facts = sentences(p.content).filter((s) => !seen.has(p.sourceId + s));
    if (!facts.length) continue;
    facts.forEach((s) => seen.add(p.sourceId + s));
    const label = p.sourceId + "|" + (p.section ?? "");
    if (last !== label) {
      lines.push("### " + plain(p.sourceTitle) + (p.section ? " · " + plain(p.section) : ""));
      last = label;
    }
    lines.push("- **Sayfa " + p.pageNumber + "** · " + plain(facts.join(" ")) + " " + tag(p));
    used.push(p.refIndex);
  }
  return { answerMarkdown: lines.join("\n"), usedCitationIndices: used };
}
// Require inline evidence for every line. Unknown references, new figures and weak paraphrases fail closed.
export function supported(out: Answer, passages: readonly Passage[], question: string) {
  const used = new Set<number>();
  for (const line of out.answerMarkdown.split("\n").filter((s) => s.trim())) {
    const ids = Array.from(line.matchAll(/\[(\d+)\]/g), (m) => Number(m[1]));
    if (!ids.length) return false;
    const claim = line.replace(/\[\d+\]/g, "").trim();
    const terms = words(claim);
    if (!terms.length) return false;
    for (const id of ids) {
      const p = passages.find((x) => x.refIndex === id);
      if (!p) return false;
      const text = clean(p.content);
      if (numbers(claim).some((n) => !numbers(text).includes(n))) return false;
      if (question && numbers(claim).length && !/toplam/.test(normalize(question))) {
        const ranked = focus([p], question)[0];
        if (ranked?.hits && numbers(claim).some((n) => !numbers(ranked.best).includes(n)))
          return false;
      }
      if (terms.filter((t) => lexicalMatches(text, t) > 0).length / terms.length < 0.7)
        return false;
      if (
        question &&
        !questionTerms(question).some((k) => lexicalMatches(text, k)) &&
        (p.similarity ?? 0) < 0.28
      )
        return false;
      if (quantity(normalize(question)) && !relevantValue(claim, question)) return false;
      if (
        /degil|yoktur|olmaz/.test(normalize(claim)) !== /degil|yoktur|olmaz/.test(normalize(text))
      )
        return false;
      used.add(id);
    }
  }
  return (
    used.size > 0 &&
    out.usedCitationIndices.every((i) => used.has(i)) &&
    [...used].every((i) => out.usedCitationIndices.includes(i))
  );
}

// Check completeness separately from citation validity.
export function completeResponse(out: Answer, local: Answer, question: string) {
  const strip = (s: string) => s.replace(/\[\d+\]/g, "").trim();
  const proposed = strip(out.answerMarkdown),
    original = strip(local.answerMarkdown);
  if (!local.usedCitationIndices.every((id) => out.usedCitationIndices.includes(id))) return false;
  if (
    !proposed ||
    /[,;:…-]$/.test(proposed) ||
    /(?:\bve|\bile|\bveya|\bolup)[.]?$/.test(normalize(proposed))
  )
    return false;
  const terms = [...new Set(words(original).filter((w) => w.length > 3))];
  if (
    terms.length >= 4 &&
    terms.filter((t) => termMatch(proposed, t)).length < Math.ceil(terms.length * 0.55)
  )
    return false;
  const qualifiers = (text: string) =>
    normalize(text).match(
      /\b(?:\w+(?:maz|mez|miyor|madi|medi|mamali\w*|memeli\w*|mayiniz|meyiniz|mamalari|memeleri)|haric|degil\w*|yasak\w*|yalniz|ancak|hayir)\b/g,
    ) ?? [];
  // An added negation can invert an otherwise faithful list of requirements.
  if (qualifiers(original).join("|") !== qualifiers(proposed).join("|")) return false;
  for (const part of normalize(question).split(/\s+ve\s+/)) {
    if (!/\b(?:kim|mi|mu|kac|hangi)\b/.test(part)) continue;
    const keys = questionTerms(part).filter((t) => termMatch(original, t));
    if (keys.length && !keys.some((t) => termMatch(proposed, t))) return false;
  }
  if (quantity(normalize(question))) {
    const known = numbers(question);
    const values = (text: string) => numbers(text).filter((v) => !known.includes(v));
    if (values(original).join("|") !== values(proposed).join("|")) return false;
  }
  const subject = normalize(question).match(/\bnasil bir\s+([a-z]{4,})/)?.[1];
  if (subject && termMatch(original, subject) && !termMatch(proposed, subject)) return false;
  if (
    /fark|karsilastir|arasindaki/.test(normalize(question)) &&
    questionTerms(question).some((t) => termMatch(original, t) && !termMatch(proposed, t))
  )
    return false;
  return true;
}
