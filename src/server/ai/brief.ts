import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { plain, pageText, sentences, matches } from "./passage";
import { courseConcepts } from "./course";
import { missing, type Answer } from "./evidence";

export function cited(text: string, ...pages: Chunk[]) {
  return (
    text
      .replace(/\[(\d+)\]/g, "($1)")
      .replace(/\|/g, "·")
      .trim() +
    " " +
    [...new Set(pages.map((p) => "[" + p.refIndex + "]"))].join(" ")
  );
}
export function assemble(lines: string[]): Answer {
  const answerMarkdown = lines.join("\n");
  const usedCitationIndices = [
    ...new Set(Array.from(answerMarkdown.matchAll(/\[(\d+)\]/g), (m) => Number(m[1]))),
  ];
  return { answerMarkdown, usedCitationIndices };
}
const numbers = [
  "sifir",
  "bir",
  "iki",
  "uc",
  "dort",
  "bes",
  "alti",
  "yedi",
  "sekiz",
  "dokuz",
  "on",
];
export function quantityNumber(v: string) {
  return /^\d+$/.test(v) ? Number(v) : v === "tek" ? 1 : numbers.indexOf(v);
}
export function scope(question: string) {
  const q = plain(question);
  const amount = q.match(
    /\b(\d{1,2}|tek|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (madde|cumle|satir)\w*/,
  );
  const count = amount ? Math.min(10, quantityNumber(amount[1]!)) : undefined;
  const keywords = q
    .replace(amount?.[0] ?? "", "")
    .split(" ")
    .filter(
      (s) =>
        s.length >= 3 &&
        !/^(?:yalniz\w*|sadece|kisa\w*|akademik|bilimsel|sinav\w*|ders\w*|belge\w*|dokuman\w*|kaynak\w*|butun|tum\w*|genel\w*|ozet\w*|detayli|ayrintili|notu|notlar\w*|konu\w*|hazir\w*|cikar\w*|yapar\w*|hazirla\w*|olan|olu[s]tur\w*|bana|ver|yaz|yap|anlat\w*|icerig\w*|baglantili|birlestir\w*|vize|final|ana|hatlariyla|fikri|bir|tek|icin|gore|maddeler|paragraf|lutfen|istiyorum|uzun|ile|gibi|pdf|slayt\w*|misin|edebilir|edip|hakkinda|odaklan\w*)$/.test(
          s,
        ),
    );
  return {
    q,
    count,
    one: count === 1 && amount?.[2] === "cumle",
    keywords: [...new Set(keywords.map((s) => s.slice(0, 5)))],
  };
}
const finish = (s: string) => s.trim().replace(/[.!?]+$/, "");
function format(lines: string[], one: boolean) {
  if (!one) return assemble(lines.map((l) => "- " + l));
  return assemble([
    lines
      .map((l) => l.replace(/[.!?]\s+\[/g, " [").replace(/(?<=[\p{L}])\.\s+(?=\p{Lu})/gu, ", "))
      .join(", ") + ".",
  ]);
}

// Match an exact response code before its class. Grouped codes may share
// an action, but each has to retain its own meaning and citation.
export function decisionRows(chunks: readonly Chunk[], question: string, summary = false) {
  const q = plain(question);
  if (/fark|kiyasla|karsilastir/.test(q) && !/adim|eylem|islem|tablo|kontrol|yapmali/.test(q))
    return;
  const keys = [...new Set(q.match(/\b[1-5](?:\d\d|xx)\b/g) ?? [])];
  if (
    !keys.length ||
    keys.length > 10 ||
    (!summary &&
      !/hata|kod|kontrol|tekrar|adim|iste[kğ]|durum|tablo|yanit|denem|bekle|gonder|karar/.test(q))
  )
    return;
  if (
    /\bkac (?:saniye|dakika|saat)\b/.test(q) &&
    /bekle|yeniden dene/.test(q) &&
    /zorunlu|kesin|sart|gerek/.test(q)
  ) {
    const explicit = chunks.flatMap((c) =>
      sentences(c)
        .filter(
          (t) =>
            keys.some((k) => plain(t).split(" ").includes(k)) &&
            /\b\d+ (?:saniye|dakika|saat)\b/.test(plain(t)) &&
            !/ornek|ornegin|olabilir/.test(plain(t)) &&
            /zorunlu|sart|gerek|mali|meli/.test(plain(t)),
        )
        .map((t) => cited(t, c)),
    );
    return explicit.length
      ? assemble(explicit)
      : {
          ...missing,
          answerMarkdown: "Bu durum için kaynaklarda zorunlu bir bekleme süresi doğrulanamadı.",
        };
  }
  if (/\bkac\b|kesin|zorunlu|saniye|dakika|sart kos|en az|ornek ver/.test(q)) return;
  const entries = chunks.flatMap((c) =>
    pageText(c)
      .split("\n")
      .flatMap((line) => {
        const row = line.match(
          /^\s*([1-5](?:\d\d|xx)(?:\s*\/\s*[1-5](?:\d\d|xx))*)\s*([^→]*?)\s*→\s*(.+)$/i,
        );
        if (!row) return [];
        return [
          {
            codes: row[1]!.toLowerCase().split(/\s*\/\s*/),
            meaning:
              !!row[2] ||
              (!/xx/i.test(row[1]!) &&
                /(?:olabilir|bulunamadi|gecersiz|izin yok|islendi)$/.test(plain(row[3]!))),
            text: row[3]!,
            c,
          },
        ];
      }),
  );
  if (
    !entries.length ||
    !entries.some((e) => keys.some((k) => e.codes.includes(k) || e.codes.includes(k[0] + "xx")))
  )
    return;
  const table = /tablo|sutun/.test(q);
  const rows: string[] = [];
  for (const key of keys) {
    const exact = entries.filter((e) => e.codes.includes(key));
    const reason = exact.find((e) => e.meaning);
    const action =
      exact.find((e) => !e.meaning) ??
      entries.find((e) => !e.meaning && e.codes.includes(key[0] + "xx"));
    if (!reason && !action) {
      rows.push(key + " için kaynakta karar bulunamadı.");
      continue;
    }
    const cause = reason ? cited(reason.text, reason.c) : "Belirtilmemiş";
    let step = action ? cited(action.text, action.c) : "Belirtilmemiş";
    // A shared instruction can cover separate checks. Keep the relevant
    // clause only when both it and the reason explicitly support the match.
    if (
      table &&
      reason &&
      action &&
      action.codes.length > 1 &&
      /kimlik bilgisi ve izinleri kontrol et/.test(plain(action.text))
    ) {
      if (/kimlik dogrulama/.test(plain(reason.text)))
        step = cited("Kimlik doğrulama bilgisini kontrol et.", reason.c, action.c);
      else if (/izin yok/.test(plain(reason.text)))
        step = cited("İşlem iznini kontrol et.", reason.c, action.c);
    }
    if (table) rows.push("| " + key + " | " + cause + " | " + step + " |");
    else
      rows.push(
        "**" +
          key +
          "** · " +
          [(!summary || !action) && reason ? cause : "", action ? step : ""]
            .filter(Boolean)
            .join(" "),
      );
  }
  if (table)
    return assemble([
      "| Kod | Olası neden | İlk adım |",
      "| --- | --- | --- |",
      ...rows.map((r) => (r.startsWith("|") ? r : "| " + r + " | — | — |")),
    ]);
  return format(rows, scope(question).one);
}

export function scopedSummary(chunks: readonly Chunk[], question: string): Answer | undefined {
  const ex = plain(question).match(/\b(\w{3,})(?: konusu\w*)? (?:haric|disinda|olmadan)\b/);
  if (ex) {
    const excluded = ex[1]!.slice(0, 5);
    chunks = chunks.filter((c) => !matches(pageText(c), [excluded]));
    question = plain(question).replace(ex[0], "");
  }
  const { q, keywords, count, one } = scope(question);
  if (!keywords.length && !count && !ex) return;
  const decisions = decisionRows(chunks, question, true);
  if (decisions) return decisions.usedCitationIndices.length ? decisions : missing;
  const named = courseConcepts(chunks)
    .filter((p) => {
      const title = plain(p.title);
      return title.length >= 2 && (" " + q + " ").includes(" " + title + " ");
    })
    .filter(
      (p, _, all) =>
        !all.some(
          (other) =>
            other !== p &&
            plain(other.title) !== plain(p.title) &&
            (" " + plain(other.title) + " ").includes(" " + plain(p.title) + " ") &&
            !q.replace(plain(other.title), "").includes(plain(p.title)),
        ),
    )
    .sort((a, b) => q.indexOf(plain(a.title)) - q.indexOf(plain(b.title)));
  if (named.length && !keywords.some((s) => /ornek|onem|uygul|istis|sure|neden|nasil/.test(s))) {
    const defs = named
      .slice(0, count ?? 5)
      .map((p) => cited("**" + p.title + "** · " + finish(p.definition) + ".", p.c));
    if (count && count > defs.length) {
      for (const p of named) {
        for (const extra of [p.why, p.example])
          if (extra && defs.length < count) defs.push(cited(finish(extra) + ".", p.c));
      }
    }
    return format(defs, one);
  }
  const candidates = chunks
    .flatMap((c) => {
      const lines = sentences(c).filter(
        (l) => !/^(?:hafta |teknik kavram |bolum |\d+$)/.test(plain(l)),
      );
      const title = lines[0] ?? "";
      const heading = matches(title, keywords);
      return lines.flatMap((t, i) => {
        if (t.length < 13 || t.length > 420 || /\?$|^[{}<>]|^https?:/.test(t)) return [];
        const hits = matches(t, keywords);
        if (keywords.length && !hits && !heading) return [];
        const warning =
          /istisna|sure|sart|kural|kosul/.test(q) &&
          /uygulanmaz|haric|gecerli|istisna|yalniz|ancak/.test(plain(t));
        const recommendation =
          /nerede|gerek|tutm|nasil/.test(q) &&
          /malidir|melidir|kullanilmal|oneril/.test(plain(t)) &&
          !/mamalidir|memelidir/.test(plain(t));
        const score =
          hits * 4 +
          heading * 2 +
          Number(warning) * 6 +
          Number(recommendation) * 8 -
          Number(/nerede|tutm/.test(q) && /sa |se |halinde|durumunda/.test(plain(t))) * 6 +
          Number(/[.!]$/.test(t)) +
          Number(i > 0);
        return [{ c, t, score, i }];
      });
    })
    .sort((a, b) => b.score - a.score || a.c.pageNumber - b.c.pageNumber || a.i - b.i);
  if (!candidates.length) return missing;
  const top = candidates[0]!;
  const exception = /istisna|haric/.test(q);
  const selected = candidates
    .filter(
      (r, i, all) =>
        all.findIndex((o) => o.t === r.t) === i &&
        (!keywords.length || r.score >= top.score * 0.42) &&
        (!exception || r.c.chunkId === top.c.chunkId),
    )
    .slice(0, one && exception ? 2 : (count ?? 3));
  if (exception && one) {
    const combined = selected
      .sort((a, b) => a.i - b.i)
      .map((r, i) =>
        i ? finish(r.t).replace(/^\p{Lu}/u, (c) => c.toLocaleLowerCase("tr")) : finish(r.t),
      )
      .join(", ");
    return format([cited(combined, top.c)], true);
  }
  return format(
    selected.map((r) => cited(r.t, r.c)),
    one,
  );
}
