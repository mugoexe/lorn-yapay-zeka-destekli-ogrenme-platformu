import { requestOf, semantic } from "./request";
import { sentences, roots, matches } from "./passage";
import { relationships } from "./relationships";
import { coursePages, teach } from "./course";
import { missing, type Answer } from "./evidence";
import { quantities } from "./quantities";
import { fold, words } from "../documents/turkish";
import {
  sanitizeUntrustedChunkText as clean,
  type PromptChunkContext as Chunk,
} from "./prompts/notebook";
const norm = (s: string) =>
  fold(s.toLocaleLowerCase("tr"))
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const safe = (s: string) =>
  clean(s)
    .replace(/\[(\d+)\]/g, "($1)")
    .trim();
type Fact = { c: Chunk; text: string };
function collect(facts: Fact[], note = ""): Answer {
  if (!facts.length) return missing;
  return {
    answerMarkdown:
      facts.map(({ text, c }) => "- " + safe(text) + " [" + c.refIndex + "]").join("\n") +
      (note ? "\n" + note : ""),
    usedCitationIndices: [...new Set(facts.map((f) => f.c.refIndex))],
  };
}
const compact = (s: string) => s.replace(/\s+/g, " ").trim();
const includes = (a: string, b: string) => !!b && (" " + a + " ").includes(" " + b + " ");
const canon = (s: string) =>
  norm(s)
    .replace(/\bkey\b/g, "anahtar")
    .replace(/anahtar\w*/g, "anahtar")
    .replace(/(?:dusur|azalt)\w*/g, "azalt")
    .replace(/(?:ayarlar|konfigurasyon)\w*/g, "ayar");
function stems(s: string) {
  return [
    ...new Set(
      words(canon(s))
        .filter(
          (t) => t.length >= 4 && !/^(ders|hang|ornek|karsilastir|soru|acikla|olara|sayf)/.test(t),
        )
        .map((t) => t.slice(0, t.length > 5 ? 5 : 4)),
    ),
  ];
}
function overlap(s: string, terms: string[]) {
  const line = canon(s);
  return terms.filter((t) => line.includes(t)).length;
}
function label(c: Chunk) {
  return safe(c.sourceTitle).replace(/\.pdf$/i, "");
}

function specificFact(chunks: readonly Chunk[], q: string) {
  const field = [
    { key: /telefon|gsm\b/, value: /(?:\+?\d[\s()\-]*){7,15}/ },
    { key: /soyad|soy isim/, value: /soy(?:ad\p{L}*| isim)\s*[:=]?\s+\p{Lu}\p{Ll}+/u },
    { key: /posta kod/, value: /\b\d{5}\b/ },
    { key: /seri numara/, value: /[A-Za-z0-9-]*\d[A-Za-z0-9-]*/ },
    { key: /e posta|e mail/, value: /\S+@\S+\.\S+/ },
    { key: /dogum yil/, value: /\b(?:1[89]|20)\d\d\b/ },
  ].find((f) => f.key.test(q));
  if (!field || !/numara|kodu|yil|adres|soyad|soy isim|kac|kim|nedir|hangi/.test(q)) return;
  const role = q.match(/\b(egitmen|ogrenci|mudur|ogretmen|yonetici)\w*/)?.[1];
  const numbers = q.match(/\b\d+\b/g) ?? [];
  for (const c of chunks) {
    const text = safe(c.content)
      .split(/\n|(?<=[.!?])\s+/)
      .find(
        (s) =>
          field.key.test(norm(s)) &&
          field.value.test(s) &&
          (!role || norm(s).includes(role)) &&
          numbers.every((n) => includes(norm(s), n)) &&
          !/bilinm|yok|verilme/.test(norm(s)),
      );
    if (text) return collect([{ c, text }]);
  }
  return missing;
}

function multiPart(chunks: readonly Chunk[], q: string) {
  const pages = coursePages(chunks);
  const concepts = pages.filter((p) => p.definition && includes(q, norm(p.title)));
  const mentioned = new Set(
    chunks.filter((c) => includes(q, norm(label(c)))).map((c) => c.sourceId),
  );
  const compare =
    /dersler|iki (?:ders|kaynak|belge)|kaynaklar|belgeler|her ders|iki farkli/.test(q) ||
    mentioned.size >= 2;
  const selected = mentioned.size >= 2 ? pages.filter((p) => mentioned.has(p.c.sourceId)) : pages;
  if (compare) {
    const same = concepts.filter(
      (p) =>
        selected.includes(p) &&
        concepts.some((o) => o.c.sourceId !== p.c.sourceId && norm(o.title) === norm(p.title)),
    );
    if (same.length) {
      const grouped = [...new Map(same.map((p) => [p.c.sourceId, p])).values()].sort((a, b) =>
        label(a.c).localeCompare(label(b.c), "tr"),
      );
      return collect(
        grouped.slice(0, 6).map((p) => ({
          c: p.c,
          text:
            "**" +
            label(p.c) +
            " · " +
            p.title +
            "** " +
            p.definition +
            (p.example ? " Örnek — " + p.example : "") +
            (p.why ? " Önemi — " + p.why : ""),
        })),
        grouped.length < 2 ? "Diğer kaynakta aynı kavramı doğrulayamadım." : "",
      );
    }
  }
  // A condition and its consequence must come from the same sentence.
  const condition = canon(q).match(
    /\b([a-z]{3,}?)(?:diginda|tiginda|dugunda|tugunda|arsa|erse|irsa|ursa|sa|se)\b/,
  );
  if (condition && /ne yap|adim|uygula|ne ol|gerek/.test(q)) {
    const term = condition[1]!;
    const actions = selected
      .flatMap((p) =>
        p.body
          .filter(
            (s) => canon(s).includes(term) && /meli|mali|yap|gerek|olustur|edil/.test(norm(s)),
          )
          .map((text) => ({
            text,
            c: p.c,
            score:
              overlap(
                text + " " + p.title,
                stems(q).filter((t) => !t.startsWith(term)),
              ) + 1,
          })),
      )
      .sort((a, b) => b.score - a.score);
    const action = actions[0];
    if (action && action.score >= 2) {
      if (compare || q.includes("neden")) {
        const why = selected
          .filter(
            (p) =>
              (!compare || p.c.sourceId !== action.c.sourceId) &&
              /neden|nicin/.test(norm(p.title)) &&
              p.body.length &&
              overlap(p.title, stems(q)) >= 2,
          )
          .sort((a, b) => overlap(b.title, stems(q)) - overlap(a.title, stems(q)))[0];
        if (why)
          return collect([
            { c: why.c, text: "**" + label(why.c) + "** " + why.body.slice(0, 3).join(" ") },
            { c: action.c, text: "**" + label(action.c) + "** " + action.text },
          ]);
        return collect([action], "Nedenini diğer kanıtlarda doğrulayamadım.");
      }
      return collect([action]);
    }
  }
  if (/arasinda/.test(q)) {
    const pair = q.match(/(\w+) (?:ile|ve) (\w+) arasinda/);
    if (pair)
      for (const p of pages) {
        const a = p.body.findIndex((s) => norm(s) === pair[1]),
          b = p.body.findIndex((s) => pair[2]!.startsWith(norm(s)) && s.length >= 4);
        if (a >= 0 && b > a + 1 && b - a < 12)
          return collect([
            { c: p.c, text: p.body.slice(a + 2 < b ? a + 2 : a + 1, b).join(" · ") },
          ]);
      }
  }
  if (/ornek|birim|eslestir/.test(q))
    for (const p of pages) {
      const names = p.title.split(/ ve | ile /i);
      if (names.length !== 2 || !names.every((n) => includes(q, norm(n)))) continue;
      const facts = names
        .map((name, i) => {
          const from = p.body.indexOf(name),
            to = p.body.indexOf(names[i + 1] ?? "");
          const example =
            from < 0
              ? undefined
              : p.body
                  .slice(from + 1, to > from ? to : undefined)
                  .find((s) => /^ornek\b/.test(norm(s)) && /\d/.test(s));
          return example ? { c: p.c, text: name + " · " + example } : undefined;
        })
        .filter((f) => !!f);
      if (facts.length === names.length) return collect(facts);
    }
  const split = q.split(/\s+(?:ve|ayrica)\s+/);
  if (split.length >= 2 && split.every((s) => /\b(kac|hangi|kim|ne)\b/.test(s))) {
    for (const p of pages) {
      const items = safe(p.c.content)
        .split(/(?:^|\n)\s*\d+[-.)]\s+/)
        .slice(1)
        .map((t) => compact(t.split(/(?<=[.!?])\s+/)[0]!));
      if (items.length < 2) continue;
      const picks = split
        .map(
          (s) =>
            items
              .map((text) => ({ c: p.c, text, score: overlap(text, stems(s)) }))
              .sort((a, b) => b.score - a.score)[0]!,
        )
        .filter((r) => r.score > 0);
      if (new Set(picks.map((r) => r.text)).size === split.length) return collect(picks);
    }
  }
  const count = q.match(
    /\b(iki|uc|dort|bes|[2-9]) (?:[a-z]+ ){0,3}(?:yontem|madde|oneri|adim|sebep|neden)/,
  )?.[1];
  if (count) {
    const n = Number(count) || ["", "", "iki", "uc", "dort", "bes"].indexOf(count);
    const candidates = pages.flatMap((p) =>
      p.body
        .filter((s) => s.split(/,\s+| ve /).length >= n && overlap(s, stems(q)) >= 2)
        .map((text) => ({ c: p.c, text })),
    );
    if (candidates.length) return collect([candidates[0]!]);
  }
  if (/disinda|surum|versiyon|ayarlar/.test(q) && /kaydet|kayded|takip|izle|surum/.test(q)) {
    const p = pages
      .filter((p) => p.body.filter((s) => /surum|versiyon/.test(norm(s))).length >= 2)
      .sort((a, b) => overlap(b.body.join(" "), stems(q)) - overlap(a.body.join(" "), stems(q)))[0];
    if (p && overlap(p.body.join(" "), stems(q)) >= 2) {
      const skip = q.match(/(\w+) (?:ve|ile) (\w+) disinda/)?.slice(1) ?? [];
      const rows = p.body.filter(
        (s) =>
          /surum|versiyon|ayar|bagimlilik|konfigurasyon/.test(norm(s)) &&
          !skip.some((t) => norm(s).startsWith(t + " ")),
      );
      if (rows.length) return collect(rows.map((text) => ({ c: p.c, text })));
    }
  }
  if (
    concepts.length === 1 &&
    /neden onemli|kontrol|gerek|dogrula|yine de|kullanilsa|nasil uygulan/.test(q)
  ) {
    const p = concepts[0]!;
    if (p.why) return collect([{ c: p.c, text: p.definition + " " + p.why }]);
  }
  if (concepts.length < 2) return relationships(chunks, q, collect);
}
export function inquiry(chunks: readonly Chunk[], question: string) {
  const { q, parts } = requestOf(question);
  if (
    parts.length > 1 &&
    !chunks.some((c) => /^\s*\d+[-.)]\s+/m.test(c.content) && overlap(c.content, stems(q)) >= 3)
  ) {
    const facts = chunks.flatMap((c) =>
      sentences(c)
        .filter((s) => /[.!?]$/.test(s))
        .map((text) => ({ text, c })),
    );
    const picks = parts
      .map((part) => {
        const terms = roots(part);
        return facts
          .map((f) => ({ ...f, n: matches(semantic(f.text), terms) }))
          .filter((f) => f.n >= 2)
          .sort((a, b) => b.n - a.n || a.c.pageNumber - b.c.pageNumber)[0];
      })
      .filter((p) => !!p);
    if (
      new Set(picks.map((p) => p.text)).size === parts.length &&
      !/hesap|fark|karsilastir|tablo|ornek|adim|yuzde/.test(q)
    )
      return collect(picks);
  }
  if (/tanim/.test(q) && /tur|bilesen|icerik/.test(q)) {
    const hit = coursePages(chunks).find((p) => p.definition && includes(q, norm(p.title)));
    if (hit) return collect([{ c: hit.c, text: hit.title + " · " + hit.definition }]);
  }
  return (
    specificFact(chunks, q) ??
    quantities(chunks, question) ??
    multiPart(chunks, q) ??
    teach(chunks, question)
  );
}
