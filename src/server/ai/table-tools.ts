import { pageText, plain, named } from "./passage";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { missing, type Answer } from "./evidence";

type Column = { name: string; key: string; unit: string; index: number };
type Row = { label: string; values: number[] };
const fmt = (v: number) => v.toLocaleString("tr", { maximumFractionDigits: 4, useGrouping: false });
const stem = (s: string) =>
  plain(s)
    .replace(/lig(?=[iaueo]|$)/g, "lik")
    .replace(/g(?=i\b)/g, "k");
const value = (r: Row, c: Column) => r.values[c.index]!;
const sum = (rows: Row[], c: Column) => rows.reduce((n, r) => n + value(r, c), 0);
const atom = /^[+−-]?\d{1,12}(?:[.,]\d{1,8})?$/;
export function readTables(body: string) {
  const grid = body.split(/\n/).map((l) =>
    l
      .trim()
      .replace(/^\||\|$/g, "")
      .split(/\s*(?:\||;|\t)\s*/),
  );
  const tables = [];
  for (const [i, h] of grid.entries()) {
    if (h.length < 2 || h.length > 16 || !h.slice(1).every((s) => /^\p{L}/u.test(s))) continue;
    const columns = h.slice(1).map((name, index) => ({
      name,
      index,
      key: stem(name.split(/[([]/)[0]!),
      unit: name.match(/[([](.+?)[)\]]/)?.[1] ?? "",
    }));
    const rows: Row[] = [];
    let bad = new Set(columns.map((c) => c.key)).size !== columns.length;
    for (const row of grid.slice(i + 1)) {
      if (row.length === 1) break;
      if (row.every((c) => /^:?-+:?$/.test(c))) continue;
      if (
        row.length !== h.length ||
        !row[0] ||
        row.slice(1).some((s) => !atom.test(s)) ||
        rows.some((r) => plain(r.label) === plain(row[0]!))
      ) {
        bad = true;
        break;
      }
      rows.push({
        label: row[0],
        values: row.slice(1).map((x) => Number(x.replace("−", "-").replace(",", "."))),
      });
    }
    if (rows.length || bad)
      tables.push({
        label: h[0]!,
        line: i,
        columns,
        rows,
        bad: bad || rows.length > 80 || !rows.length,
      });
  }
  return tables;
}
function constraint(q: string, col: Column) {
  const own = q;
  const unit = plain(col.unit);
  const stated = q.match(/\b\d+(?:[.,]\d+)? (dakika|derece|saat|tl|puan|adet|metre)\w*/)?.[1];
  if (stated && stated !== unit && !(stated === "derece" && unit === "c")) return;
  const limit = own.match(
    /(?:^| )(-?\d+(?:[.,]\d+)?|sifir)\w*(?: (?:dakika|derece|saat|tl|puan|adet)\w*)? (?:daha )?(uzer|yuksek|buyuk|fazla|alt|az|kisa|dusuk|kucuk)\w*/,
  );
  if (!limit) return;
  const bound = limit[1] === "sifir" ? 0 : Number(limit[1]!.replace(",", "."));
  const gt = /uzer|yuksek|buyuk|fazla/.test(limit[2]!);
  return {
    test: (r: Row) => (gt ? value(r, col) > bound : value(r, col) < bound),
    caption: col.name + (gt ? " > " : " < ") + fmt(bound),
  };
}
function evaluate(table: ReturnType<typeof readTables>[number], q: string, raw: string) {
  const { rows, columns, bad } = table;
  // An adjective may name the measure indirectly, e.g. "uzun" for "uzunluk".
  const adjective = q.match(/\ben (\w{4,})\b/)?.[1];
  if (adjective) {
    const field = columns.find((c) => c.key.replace(/(?:lik|luk)$/, "") === adjective);
    if (field) q = q.replace("en " + adjective, "en yuksek " + field.key);
  }
  const ordered = columns
    .filter((c) => q.includes(c.key))
    .sort((a, b) => q.indexOf(a.key) - q.indexOf(b.key));
  const [first, second] = ordered;
  if (!first) return;
  if (bad) return null;
  const selected = rows.filter((r) =>
    q
      .replace(/ (?:yaz|ver|bul|goster)$/, "")
      .split(" ")
      .includes(plain(r.label)),
  );
  if (/topla|ortalama|fark/.test(q)) {
    if (selected.length === 1 && /\b(?:ve|ile)\b/.test(q) && !/\b(?:en dusuk|en yuksek)\b/.test(q))
      return null;
    if (
      !selected.length &&
      ((q.includes(" icin") && !ordered.some((c) => q.includes(c.key + " icin"))) ||
        /\b(?:yalniz\w*|sadece|olanlar|haric|disinda|olmayan)\b/.test(q))
    )
      return null;
    if (/en az \d+|en fazla \d+|esit|haric|disinda|olmayan/.test(q)) return null;
  }
  const axis = stem(table.label).replace(/k$/, "");
  if (axis.length >= 3 && !selected.length && /topla|ortalama|fark/.test(q)) {
    const prior = q.split(" ").findIndex((w) => w.startsWith(axis));
    if (prior > 0) {
      const w = q.split(" ")[prior - 1]!;
      if (
        !/^(tum|her|bu|butun|bazi|ilk|son|kac|toplam|farkli|iki|uc|dort|bes|tabloda\w*|sayisi\w*|olan|suren|arasinda|\w*daki|\w*deki|\d+)$/.test(
          w,
        ) &&
        q.split(" ")[prior]!.match(/(?:in|un|nin|nun|de|da|te|ta)$/)
      )
        return null;
    }
  }
  const subset = selected.length ? selected : rows;
  const detail = (items: Row[]) =>
    items
      .map(
        (r) =>
          r.label + " (" + columns.map((c) => c.name + " = " + fmt(value(r, c))).join(", ") + ")",
      )
      .join(" · ");
  const allRows = detail(subset);
  const filter =
    /altindaki|uzerindeki|dusen|asan|gecen|arasi olan|yukari|eksi olan|arti olan|\d+\w* (?:az|fazla|dusuk|yuksek)\b|sifir\w* (?:uzer|alt)|\b(?:kisa|uzun|uzerinde\w*|altinda\w*|buyuk|kucuk|daha az|daha fazla|haric|fazla olan|az olan|pozitif|negatif)\b/.test(
      q,
    ) && !/\ben (?:az|fazla|buyuk|kucuk)\b/.test(q);
  if (filter && /ortalama|toplam|topla/.test(q)) {
    const metric =
      ordered.find((c) => /ortalama|toplam|topla/.test(q.slice(0, q.indexOf(c.key)))) ??
      ordered.at(-1)!;
    const condCol = ordered.find((c) => c !== metric) ?? metric;
    // Preserve decimal separators and signed thresholds in the original question.
    const source = raw.toLocaleLowerCase("tr").replace(/−/g, "-");
    const parsed = stem(source.replace(/-?\d+(?:[.,]\d+)?/g, " 0 ")).replace(
      /\b0\b/g,
      (() => {
        const ns = source.match(/-?\d+(?:[.,]\d+)?/g) ?? [];
        return (n: string) => ns.shift() ?? n;
      })(),
    );
    const cond = constraint(parsed, condCol);
    if (!cond || /haric|veya|esit|en az|en fazla/.test(q)) return null;
    const kept = subset.filter(cond.test);
    if (!kept.length) return null;
    const avg = q.includes("ortalama");
    return (
      cond.caption +
      " · " +
      detail(kept) +
      "\n" +
      (avg ? "Ortalama" : "Toplam") +
      " = (" +
      kept.map((r) => fmt(value(r, metric))).join(" + ") +
      ")" +
      (avg ? " / " + kept.length : "") +
      " = " +
      fmt(sum(kept, metric) / (avg ? kept.length : 1)) +
      " " +
      metric.unit
    );
  }
  if (
    selected.length &&
    /toplam|topla/.test(q) &&
    ordered.length === 1 &&
    !/basina|ortalama/.test(q)
  ) {
    if (first.unit === "%" || /\b(?:disinda|haric|olmayan)\b/.test(q)) return null;
    return (
      allRows +
      "\nToplam = " +
      selected.map((r) => fmt(value(r, first))).join(" + ") +
      " = " +
      fmt(sum(selected, first)) +
      " " +
      first.unit
    );
  }
  if (/basina|tek (?:kopya|adet)|birim (?:fiyat|maliyet)/.test(q)) {
    const cost = columns.find((c) => /maliyet|tutar|gider|bedel/.test(c.key));
    const count = columns.filter((c) => /^(adet|kopya|birim)$/.test(plain(c.unit)));
    if (
      !cost ||
      !q.includes(cost.key) ||
      count.length !== 1 ||
      !cost.unit ||
      (!/(?:tamam|toplam|butun|tum|hepsi|ortalama)/.test(q) && !selected.length)
    )
      return null;
    const n = sum(subset, count[0]!),
      v = sum(subset, cost);
    if (n <= 0 || subset.some((r) => value(r, count[0]!) <= 0)) return null;
    return (
      allRows +
      "\nBirim maliyet = " +
      fmt(v) +
      " / " +
      fmt(n) +
      " = " +
      (v / n).toLocaleString("tr", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) +
      " " +
      cost.unit +
      "/" +
      count[0]!.unit
    );
  }
  if (/azalmis|artmis|azaldi|artti|goreli|yuzde kac/.test(q) && first.unit === "%") {
    const pair = rows
      .filter((r) =>
        q
          .split(" ")
          .some(
            (w) =>
              w === plain(r.label) ||
              (w.startsWith(plain(r.label)) &&
                /^(dan|den|ya|ye|a|e)$/.test(w.slice(plain(r.label).length))),
          ),
      )
      .sort((a, b) => q.indexOf(plain(a.label)) - q.indexOf(plain(b.label)));
    if (pair.length !== 2) return null;
    const [a, b] = pair.map((r) => value(r, first)) as [number, number];
    if (a <= 0) return null;
    return (
      detail(pair) +
      "\nGöreli değişim = (" +
      fmt(b) +
      " − " +
      fmt(a) +
      ") / " +
      fmt(a) +
      " × 100 = %" +
      fmt(((b - a) * 100) / a) +
      " · " +
      (a === b
        ? "Değişim yok"
        : (a > b ? "Azalma" : "Artış") +
          " %" +
          ((Math.abs(b - a) * 100) / a).toLocaleString("tr", { maximumFractionDigits: 2 }))
    );
  }
  if (
    /oran\w*|yuzdesi/.test(q) &&
    first.unit !== "%" &&
    second?.unit !== "%" &&
    /en (?:yuksek|dusuk|az|fazla)/.test(q)
  ) {
    if (
      !second ||
      first.unit !== second.unit ||
      !first.unit ||
      subset.some((r) => value(r, second) <= 0)
    )
      return null;
    const ratios = subset.map((r) => ({ r, v: value(r, first) / value(r, second) }));
    const max = (/en (?:dusuk|az)/.test(q) ? Math.min : Math.max)(...ratios.map((x) => x.v));
    return (
      first.name +
      " / " +
      second.name +
      " · " +
      ratios
        .map(
          ({ r, v }) =>
            r.label +
            " " +
            fmt(value(r, first)) +
            "/" +
            fmt(value(r, second)) +
            " = %" +
            fmt(v * 100),
        )
        .join(", ") +
      "\nSonuç · " +
      ratios
        .filter((x) => x.v === max)
        .map((x) => x.r.label)
        .join(", ") +
      " %" +
      fmt(max * 100)
    );
  }
  if (
    /en (?:yuksek|fazla|cok).+en (?:dusuk|az)|en (?:dusuk|az).+en (?:yuksek|fazla)/.test(q) &&
    /fark|ranj/.test(q)
  ) {
    const nums = subset.map((r) => value(r, first)),
      hi = Math.max(...nums),
      lo = Math.min(...nums);
    return (
      allRows +
      "\nFark = " +
      fmt(hi) +
      " − (" +
      fmt(lo) +
      ") = " +
      fmt(hi - lo) +
      " " +
      (first.unit === "%" ? "yüzde puan" : first.unit)
    );
  }
  if (/en (?:az|dusuk|yuksek|cok|fazla|buyuk|kucuk)|birinci|zirve/.test(q) && !q.includes("fark")) {
    if (filter) return null;
    const nearest =
      ordered.find((c) =>
        q.match(new RegExp(c.key + "\\w*(?: (?:sayisi|adedi|degeri)\\w*)? (?:en |birinci)")),
      ) ?? first;
    const best = (/en (?:az|dusuk|kucuk)/.test(q) ? Math.min : Math.max)(
      ...subset.map((r) => value(r, nearest)),
    );
    return nearest.name + " · " + detail(subset.filter((r) => value(r, nearest) === best));
  }
}
export function tableTool(chunks: readonly Chunk[], question: string): Answer | undefined {
  const q = stem(question);
  const docs = named(chunks, plain(question));
  if (docs.length >= 2 && /topla/.test(q)) return;
  const out = [];
  for (const c of chunks) {
    if (docs.length === 1 && docs[0]!.sourceId !== c.sourceId) continue;
    const body = pageText(c).replace(/\[(\d+)\]/g, "($1)");
    for (const t of readTables(body)) {
      const count = t.columns.find(
        (x) => q.includes(x.key) && !/hasar|kirik|bozuk|kusur|ariza/.test(x.key),
      );
      const defect = t.columns.find((x) => /hasar|kirik|bozuk|kusur|ariza/.test(x.key));
      let s = evaluate(t, q, question);
      if (count && defect && /saglam|hasarsiz|kusursuz/.test(q)) {
        if (
          t.bad ||
          count === defect ||
          count.unit !== defect.unit ||
          !/\bdahil\w*/.test(plain(body)) ||
          /dahil degil/.test(plain(body)) ||
          t.rows.some((r) => value(r, defect) > value(r, count))
        )
          return missing;
        const total = sum(t.rows, count),
          damaged = sum(t.rows, defect);
        s =
          t.rows
            .map((r) => r.label + " (" + value(r, count) + " − " + value(r, defect) + ")")
            .join(" + ") +
          "\nSağlam = " +
          total +
          " − " +
          damaged +
          " = " +
          (total - damaged) +
          " " +
          count.unit;
      }
      if (s === null) return missing;
      if (s) out.push({ s, c });
    }
  }
  if (out.length > 1) return missing;
  if (out[0]) {
    const { s, c } = out[0];
    return {
      answerMarkdown: s
        .split("\n")
        .map((x) => x + " [" + c.refIndex + "]")
        .join("\n"),
      usedCitationIndices: [c.refIndex],
    };
  }
}
