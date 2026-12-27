import { plain, pageText } from "./passage";
import { readTables } from "./table-tools";
import { quantityNumber, assemble, cited } from "./brief";
import { missing, type Answer } from "./evidence";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";

// The topic stores counts, never a trusted total. Re-resolve unit prices
// from the current user's selected version on every subsequent turn.
export function reviseOrder(subject: string, question: string) {
  const q = plain(question);
  const base = plain(subject);
  const orders = [
    ...base.matchAll(/\b(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (\w+) (\w+)/g),
  ];
  if (orders.length < 1 || !/art|azal|eksil|ekle|daha|cikar/.test(q)) return;
  const delta = q.match(
    /\b(\d+|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (?:(?:kisi|adet|tane|bilet|birim) )?(art\w*|azal\w*|eksil\w*|ekle\w*|daha|cikar\w*)\b/,
  );
  if (!delta || !/sayi|adet|toplam|tutar|kisi/.test(q)) return;
  const affected = orders.filter((m) => q.split(" ").includes(m[2]!));
  if (affected.length !== 1 || /fiyat|indirim|zam\b|yuzde|\btl art/.test(q)) return null;
  const target = affected[0]!;
  const n =
    quantityNumber(target[1]!) +
    (/azal|eksil|cikar/.test(delta[2]!) ? -1 : 1) * quantityNumber(delta[1]!);
  if (n < 0 || n > 100000) return null;
  const next = orders
    .map((m) => [m === target ? n : quantityNumber(m[1]!), m[2]!, m[3]!] as const)
    .filter(([count]) => count > 0);
  if (!next.length) return null;
  return (
    next
      .map(([count, kind, item]) => count + " " + kind + " " + item.replace(/(?:le|la)$/, ""))
      .join(" ve ") + " birlikte toplam kac TL tutar?"
  );
}
export const clarifyOrder = "Hangi kalemin adedini ne kadar değiştirmek istediğini belirtir misin?";
export function numericalCheck(chunks: readonly Chunk[], question: string): Answer | undefined {
  const q = plain(question);
  if (
    q.endsWith("birlikte toplam kac tl tutar") &&
    /^\d+ \w+ \w+ birlikte toplam kac tl tutar$/.test(q)
  ) {
    const [n, kind, item] = q.split(" ");
    const prices = chunks.flatMap((c) =>
      Array.from(pageText(c).matchAll(/(\p{L}+)\s+(\p{L}+)\s+(\d+(?:[.,]\d+)?)\s*TL\b/giu))
        .filter((m) => plain(m[1]!) === kind && plain(m[2]!).startsWith(item!))
        .map((m) => ({ c, label: m[1], value: Number(m[3]!.replace(",", ".")) })),
    );
    if (prices.length !== 1 || Number(n) > 100000) return missing;
    const p = prices[0]!;
    return assemble([
      cited(
        p.label +
          " (" +
          n +
          " × " +
          p.value.toLocaleString("tr") +
          " TL) = " +
          (Number(n) * p.value).toLocaleString("tr") +
          " TL",
        p.c,
      ),
    ]);
  }
  if (question === clarifyOrder) return { ...missing, answerMarkdown: clarifyOrder };
  if (/bilet|tarife|ucret/.test(q) && /fark|pahali|ucuz|fazla/.test(q)) {
    const kinds = [...q.matchAll(/\b(\w+) (?:bilet|tarife|ucret)\w*/g)]
      .map((m) => m[1]!)
      .filter((k) => !/^(bu|su|o|bir|iki|gore|hangi|mevcut|belirtilen)$/.test(k));
    const unknown = kinds.find(
      (k) =>
        !chunks.some(
          (c) =>
            plain(pageText(c)).includes(k + " bilet") ||
            plain(pageText(c)).includes(k + " tarif") ||
            plain(pageText(c)).includes(k + " ucret"),
        ),
    );
    if (kinds.length >= 2 && unknown)
      return {
        ...missing,
        answerMarkdown:
          "Seçilen kaynaklarda " +
          (question.split(/[^\p{L}]+/u).find((w) => plain(w) === unknown) ?? unknown) +
          " için ücret doğrulanamadı. Ücret farkı hesaplanamıyor.",
      };
  }
  if (
    !/dakika|saat|sure|zaman/.test(q) ||
    !/kazan|daha kisa|tasarruf|sure fark|dakika fark|hizli/.test(q)
  )
    return;
  const options: Answer[] = [];
  for (const c of chunks) {
    for (const t of readTables(pageText(c))) {
      if (t.bad) continue;
      const rows = t.rows.filter((r) => (" " + q + " ").includes(" " + plain(r.label) + " "));
      const cols = t.columns.filter(
        (col) =>
          /^(dakika|saat|saniye|dk)$/.test(plain(col.unit)) &&
          (/sure|zaman/.test(col.key) || q.includes(col.key)),
      );
      if (rows.length !== 2 || cols.length !== 1) continue;
      const col = cols[0]!,
        unit = plain(col.unit);
      if (/dakika|saat|saniye/.test(q) && !q.includes(unit === "dk" ? "dakika" : unit))
        return missing;
      const [a, b] = rows.sort((x, y) => x.values[col.index]! - y.values[col.index]!);
      const lo = a!.values[col.index]!,
        hi = b!.values[col.index]!;
      if (lo < 0 || hi < 0) return missing;
      const fmt = (v: number) => v.toLocaleString("tr", { maximumFractionDigits: 8 });
      options.push(
        assemble([
          cited(
            (lo === hi ? "Süreler eşit." : "**" + a!.label + "** daha kısa.") +
              " " +
              b!.label +
              " (" +
              fmt(hi) +
              ") − " +
              a!.label +
              " (" +
              fmt(lo) +
              ") = " +
              fmt(hi - lo) +
              " " +
              col.unit +
              ".",
            c,
          ),
        ]),
      );
    }
  }
  if (options.length) return options.length === 1 ? options[0] : missing;
}
