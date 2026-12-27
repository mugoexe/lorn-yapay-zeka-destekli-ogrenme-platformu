import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { named, nameOf, pageText, plain, matches, roots, sentences } from "./passage";
import { missing, type Answer } from "./evidence";
import { fold } from "../documents/turkish";
const fmt = (n: number) => n.toLocaleString("tr", { maximumFractionDigits: 6, useGrouping: false });
function sums(chunks: readonly Chunk[], q: string): Answer | undefined {
  let docs = named(chunks, q);
  if (!docs.length && /topla/.test(q))
    docs = [
      ...new Map(
        chunks
          .filter((c) =>
            pageText(c)
              .split("\n")
              .some((l) =>
                l
                  .split("|")
                  .slice(1)
                  .some((s) => s.includes("(") && q.includes(plain(s.split("(")[0]!))),
              ),
          )
          .map((c) => [c.sourceId, c]),
      ).values(),
    ].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "tr"));
  if (docs.length !== 2 || !q.includes("topla") || !/fazla|fark|karsilastir|azdir/.test(q)) return;
  const totals = docs.map((doc) => {
    const candidates = [];
    for (const c of chunks.filter((c) => c.sourceId === doc.sourceId)) {
      const rows = pageText(c)
        .split("\n")
        .map((s) =>
          s
            .trim()
            .replace(/^\||\|$/g, "")
            .split(/\s*[|;\t]\s*/),
        );
      for (const [i, row] of rows.entries())
        for (const [j, h] of row.entries()) {
          const col = h.match(/^(.+?)\s*\(([^)]+)\)$/);
          if (!j || !col || !q.includes(plain(col[1]!))) continue;
          const entries = [];
          for (const r of rows.slice(i + 1)) {
            if (r.length !== row.length) break;
            if (!r[0] || !/^[-−]?\d+(?:[.,]\d+)?$/.test(r[j]!)) return;
            entries.push({ key: r[0], value: Number(r[j]!.replace(",", ".").replace("−", "-")) });
          }
          if (
            entries.length < 2 ||
            entries.length > 40 ||
            new Set(entries.map((e) => e.key)).size !== entries.length
          )
            continue;
          const total = entries.reduce((a, b) => a + b.value, 0);
          if (Number.isFinite(total))
            candidates.push({
              c,
              metric: plain(col[1]!),
              unit: col[2]!,
              total,
              formula: entries.map((e) => e.key + " (" + fmt(e.value) + ")").join(" + "),
            });
        }
    }
    return candidates.length === 1 ? candidates[0] : undefined;
  });
  const [a, b] = totals;
  if (!a || !b || a.metric !== b.metric || a.unit !== b.unit || a.unit === "%") return missing;
  const [hi, lo] = a.total > b.total ? [a, b] : [b, a];
  const refs = [hi.c.refIndex, lo.c.refIndex];
  return {
    answerMarkdown:
      [hi, lo]
        .map(
          (r) =>
            "**" +
            nameOf(r.c) +
            "** · " +
            r.formula +
            " = " +
            fmt(r.total) +
            " " +
            r.unit +
            " [" +
            r.c.refIndex +
            "]",
        )
        .join("\n") +
      "\n**Fark** " +
      fmt(hi.total) +
      " − " +
      fmt(lo.total) +
      " = " +
      fmt(hi.total - lo.total) +
      " " +
      hi.unit +
      ". " +
      (hi.total === lo.total ? "Toplamlar eşit." : nameOf(hi.c) + " daha fazla.") +
      refs.map((i) => " [" + i + "]").join(""),
    usedCitationIndices: refs,
  };
}
export function contextualMath(
  chunks: readonly Chunk[],
  q: string,
  ground: (c: Chunk, s: string) => Answer,
) {
  const sum = sums(chunks, plain(q));
  if (sum) return sum;
  q = q.replace(/yil boyunca/g, "yilda toplam");
  const weighted = /agirlikli ortalama|donem notu|yuzdelerle/.test(q) && /kac|hesap/.test(q);
  const elapsed =
    /kac dakika|dakika fark|ne kadar zaman|sure fark/.test(q) &&
    /once|sonra|arasinda|gec/.test(q) &&
    !q.includes("tablo");
  const operands = [...q.matchAll(/\b([a-z]+)(?: puani)?\s+(\d+(?:[.,]\d+)?)/g)];
  if (!weighted && !elapsed && !/sayisi|toplam|kalan|kalir|cikar|birlikte/.test(q)) return;
  for (const c of chunks) {
    const raw = pageText(c),
      text = fold(raw.toLocaleLowerCase("tr")).replace(/\s+/g, " ");
    if (/birlikte|toplam/.test(q) && /lira|\btl\b|tutar/.test(q)) {
      const counts = [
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
      const orders = [
        ...plain(q).matchAll(/\b(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (\w+) (\w+)/g),
      ];
      if (orders.length >= 2) {
        const parts = orders
          .map(([, n, kind, item]) => {
            const prices = [
              ...text.matchAll(
                new RegExp(
                  "\\b" +
                    kind +
                    " " +
                    item!.replace(/(?:le|la)$/, "") +
                    "\\w* (\\d+(?:[.,]\\d+)?) tl\\b",
                  "g",
                ),
              ),
            ];
            if (prices.length !== 1) return;
            return {
              n: Number(n) || counts.indexOf(n!),
              kind: kind!,
              price: Number(prices[0]![1]!.replace(",", ".")),
            };
          })
          .filter((x) => !!x);
        if (parts.length === orders.length && parts.every((p) => p.n > 0 && p.n <= 100000))
          return ground(
            c,
            parts
              .map(
                (p) =>
                  (raw.split(/[^\p{L}]+/u).find((w) => plain(w) === p.kind) ?? p.kind) +
                  " (" +
                  p.n +
                  " × " +
                  fmt(p.price) +
                  " TL)",
              )
              .join(" + ") +
              " = " +
              fmt(parts.reduce((a, p) => a + p.n * p.price, 0)) +
              " TL",
          );
      }
    }
    if (weighted && operands.length === 2) {
      const rows = operands
        .map(([, k, v]) => {
          const all = [
            ...text.matchAll(
              new RegExp("\\b" + k + "\\b(?:(?!%|[.,]).){0,75}%\\s*(\\d{1,3})(?!\\d)", "g"),
            ),
          ];
          if (
            all.length !== 1 ||
            !new RegExp("\\b" + k + "(?: puani)?\\s+" + v!.replace(".", "\\.") + "(?!\\d)").test(
              text,
            )
          )
            return;
          return { label: k!, value: Number(v!.replace(",", ".")), weight: Number(all[0]![1]) };
        })
        .filter((x) => !!x);
      if (
        rows.length === 2 &&
        rows[0]!.label !== rows[1]!.label &&
        rows[0]!.weight + rows[1]!.weight === 100
      ) {
        const result = rows.reduce((a, r) => a + (r.value * r.weight) / 100, 0);
        if (Number.isFinite(result))
          return ground(
            c,
            "Ağırlıklı ortalama · " +
              rows.map((r) => r.label + " (" + fmt(r.value) + " × %" + r.weight + ")").join(" + ") +
              " = " +
              fmt(result),
          );
      }
    }
    if (elapsed) {
      const times = sentences(c)
        .flatMap((s) =>
          [...s.matchAll(/\b([01]\d|2[0-3])[:.]([0-5]\d)\b/g)].map((m) => ({
            s,
            t: m[0],
            value: Number(m[1]) * 60 + Number(m[2]),
          })),
        )
        .filter((r) => matches(r.s, roots(q)) > 0);
      const [a, b] = times;
      if (times.length === 2 && a && b && b.value >= a.value)
        return ground(
          c,
          a.s +
            (a.s === b.s ? "" : " " + b.s) +
            "\n" +
            b.t +
            " − " +
            a.t +
            " = " +
            (b.value - a.value) +
            " dakika.",
        );
    }
    const original = (w: string) => raw.split(/[^\p{L}]+/u).find((t) => plain(t) === w) ?? w;
    const rest = text.match(
      /\b(\d+) ([a-z]+) [^.]{1,30}\. ([a-z]+) (\d+) (?:tanesi|adedi) [^.]+\. (?:geri )?kalan\w* (?:tamami )?([a-z ]+)\./,
    );
    if (rest && rest[3]!.startsWith(rest[2]!) && Number(rest[1]) >= Number(rest[4])) {
      const what = rest[5]!.replace(/(?:dir|dur|tir|tur)$/, "");
      const excluded = text
        .match(/(?:tanesi|adedi) (\w+)\./)?.[1]
        ?.replace(/(?:dir|dur|tir|tur)$/, "");
      if (
        (q.includes(what) || (/cikar|haric/.test(q) && excluded && q.includes(excluded))) &&
        q.includes(rest[2]!)
      )
        return ground(
          c,
          what.split(" ").map(original).join(" ") +
            " " +
            original(rest[2]!) +
            " · " +
            rest[1] +
            " − " +
            rest[4] +
            " = " +
            fmt(Number(rest[1]) - Number(rest[4])) +
            " adet.",
        );
    }
    const rate = text.match(
      /\b(yilda|ayda|haftada|gunde) (\d+) (\w+) [^.]+\. her (\w+) (\d+) (\w+)\b/,
    );
    if (
      rate &&
      q.includes(rate[1]!) &&
      rate[4]!.startsWith(rate[3]!) &&
      q.includes(rate[6]!) &&
      /toplam/.test(q) &&
      !/\b(?:[2-9]\d*|iki|uc|dort|bes)\b/.test(q)
    )
      return ground(
        c,
        rate[2] +
          " " +
          original(rate[3]!) +
          " × " +
          rate[5] +
          " " +
          original(rate[6]!) +
          " = " +
          fmt(Number(rate[2]) * Number(rate[5])) +
          " " +
          original(rate[6]!) +
          ".",
      );
  }
  if (weighted) return missing;
}
