import { tableTool } from "./table-tools";
import { contextualMath } from "./contextual-math";
import { fold } from "../documents/turkish";
import { missing, type Answer } from "./evidence";
import { sanitizeUntrustedChunkText, type PromptChunkContext as Chunk } from "./prompts/notebook";

const norm = (v: string) => fold(v.toLocaleLowerCase("tr")).replace(/[−–]/g, "-");
const num = (s: string) => Number(s.replace(",", "."));
const fmt = (v: number) => v.toLocaleString("tr", { maximumFractionDigits: 6, useGrouping: false });
const number = "(-?\\d+(?:[.,]\\d+)?)";
const atom = new RegExp("^" + number + "$");
function grounded(c: Chunk, text: string): Answer {
  return {
    answerMarkdown: text
      .split("\n")
      .map((line) => line + " [" + c.refIndex + "]")
      .join("\n"),
    usedCitationIndices: [c.refIndex],
  };
}

// Never execute expressions from a document. Bind operands to one row or one labelled example.
function table(q: string, c: Chunk, body: string): Answer | undefined {
  // PDF text layers often retain rows but lose column separators.
  const lines = body.split("\n").map((l) =>
    l
      .trim()
      .replace(/^\||\|$/g, "")
      .split(/\s*(?:\||;|\t)\s*/),
  );
  for (const [i, header] of lines.entries()) {
    if (header.length === 1 && lines[i + 1]?.length === 1 && lines[i + 2]?.length === 1) {
      const cells = (line: string) => line.trim().split(/\s+(?![([])/);
      const fields = cells(header[0]!);
      if (fields.length < 2 || fields.length > 8 || !fields.every((f) => /^\p{L}/u.test(f)))
        continue;
      const rows: string[][] = [];
      for (const [line] of lines.slice(i + 1)) {
        const r = cells(line!);
        if (r.length !== fields.length || !r.slice(1).every((v) => atom.test(norm(v)))) break;
        rows.push(r);
      }
      if (rows.length >= 2) {
        const parsed = table(q, c, [fields, ...rows].map((r) => r.join("|")).join("\n"));
        if (parsed) return parsed;
      }
      continue;
    }
    if (header.length < 2) continue;
    const all = header
      .map((s, j) => ({
        name: s,
        j,
        key: norm(s)
          .split(/\s*[([]/)[0]!
          .trim(),
      }))
      .filter((x) => x.j > 0 && x.key.length > 1);
    const extreme = q.match(/en (az|dusuk|soguk|kucuk|cok|fazla|yuksek|sicak|buyuk)\b/);
    const columns = all
      .filter(
        (x) =>
          q.includes(x.key) || (/soguk|sicak/.test(extreme?.[1] ?? "") && x.key === "sicaklik"),
      )
      .sort((a, b) => q.indexOf(a.key) - q.indexOf(b.key));
    if (extreme && columns.length) {
      const main = columns[0]!;
      if (
        columns.length > 1 &&
        !/\b(?:ve|o|ayni)\b/.test(q) &&
        !q.includes(columns[0]!.key + " " + columns[1]!.key)
      )
        return missing;
      const records = [];
      for (const r of lines.slice(i + 1)) {
        if (r.length !== header.length) break;
        if (r.every((s) => /^:?-+:?$/.test(s))) continue;
        if (
          !r[0] ||
          !columns.every((x) => atom.test(norm(r[x.j]!)) && Number.isFinite(num(norm(r[x.j]!))))
        )
          return missing;
        records.push({ r, v: num(norm(r[main.j]!)) });
      }
      if (!records.length) continue;
      const choose =
        /az|dusuk|soguk|kucuk/.test(extreme[1]!) && !/fazla/.test(extreme[1]!)
          ? Math.min
          : Math.max;
      const value = choose(...records.map((r) => r.v));
      return grounded(
        c,
        (choose === Math.min ? "En düşük" : "En yüksek") +
          " " +
          main.name +
          " · " +
          records
            .filter((x) => x.v === value)
            .map(({ r }) => r[0] + " — " + all.map((x) => x.name + " = " + r[x.j]).join(", "))
            .join(" / "),
      );
    }
    if (columns.length === 2 && q.includes(columns[0]!.key + " " + columns[1]!.key)) columns.pop();
    if (columns.length !== 1) continue;
    const col = columns[0]!;
    const rows: { title: string; n: number }[] = [];
    for (const row of lines.slice(i + 1)) {
      if (row.length !== header.length) break;
      if (row.every((s) => /^:?-+:?$/.test(s))) continue;
      if (!row[0] || !atom.test(norm(row[col.j]!))) return missing;
      rows.push({ title: row[0], n: num(norm(row[col.j]!)) });
    }
    let unit = col.name.match(/[([]([^)\]]+)[)\]]/)?.[1] ?? "";
    const chosen = rows.filter((r) =>
      (" " + q.replace(/[^a-z0-9]+/g, " ") + " ").includes(" " + norm(r.title) + " "),
    );
    if (chosen.length === 1 && /\b(?:ve|ile)\b/.test(q) && /toplam|ortalama|fark/.test(q))
      return missing;
    const group = chosen.length ? chosen : rows;
    if (!group.length || group.length > 40 || group.some((r) => !Number.isFinite(r.n)))
      return missing;
    const values = group.map((r) => r.n);
    if (/yuzde degisim/.test(q) && unit !== "%") return missing;
    const total = values.reduce((a, b) => a + b, 0);
    let proof = "";
    if (/ortalama/.test(q))
      proof =
        "Ortalama = (" +
        values.map(fmt).join(" + ") +
        ") / " +
        values.length +
        " = " +
        fmt(total / values.length);
    else if (/ranj|aciklik|fark|yuzde degisim/.test(q)) {
      if (group.length < 2 || (/fark/.test(q) && group.length !== 2)) return missing;
      if (unit === "%") {
        if (/yuzde degisim|oransal/.test(q)) {
          if (
            group.length !== 2 ||
            values[0]! <= 0 ||
            q.indexOf(norm(group[0]!.title)) < 0 ||
            q.indexOf(norm(group[0]!.title)) >= q.indexOf(norm(group[1]!.title))
          )
            return missing;
          return grounded(
            c,
            "Yüzde değişim = (" +
              fmt(values[1]!) +
              " − " +
              fmt(values[0]!) +
              ") / " +
              fmt(values[0]!) +
              " × 100 = %" +
              fmt(((values[1]! - values[0]!) / values[0]!) * 100),
          );
        }
        unit = "yüzde puan";
      }
      const high = Math.max(...values),
        low = Math.min(...values);
      proof =
        (/fark/.test(q) ? "Fark" : "Ranj") +
        " = " +
        fmt(high) +
        " − (" +
        fmt(low) +
        ") = " +
        fmt(high - low);
    } else if (/toplam/.test(q))
      proof = "Toplam = " + values.map(fmt).join(" + ") + " = " + fmt(total);
    else if (!chosen.length) continue;
    if (!Number.isFinite(total)) return missing;
    return grounded(
      c,
      [
        col.name + " · " + group.map((r) => r.title + " = " + fmt(r.n)).join(", "),
        ...(proof ? ["Hesaplanan " + proof + " " + unit] : []),
      ].join("\n"),
    );
  }
}

export function quantities(chunks: readonly Chunk[], question: string) {
  const q = norm(question);
  const advanced = contextualMath(chunks, q, grounded) ?? tableTool(chunks, question);
  if (advanced) return advanced;
  const z = /\bz\s*[- ]?puan/.test(q) && /kac|hesapla|bul/.test(q);
  const quiz = [...q.matchAll(/\b(quiz|sinav|test|ornek|grup)\s*(\d+)/g)].map(
    (m) => m[1] + " " + m[2],
  );
  const ranges = quiz.length >= 2 && /ranj|dizi genisligi/.test(q);
  const formulas = (c: Chunk) => (c.content.match(/=\s*\([^)]*\)\s*\//g) ?? []).length;
  for (const c of z ? [...chunks].sort((a, b) => formulas(b) - formulas(a)) : chunks) {
    const body = sanitizeUntrustedChunkText(c.content).replace(/\[(\d+)\]/g, "($1)");
    const text = norm(body).replace(/\s+/g, " ");
    if (z && /z\s*[- ]?puan/.test(text)) {
      const avg = text.match(new RegExp("ortalama\\w*\\s*[:=]\\s*" + number))?.[1];
      const sd = text.match(new RegExp("standart sapma\\w*\\s*[:=]\\s*" + number))?.[1];
      if (!avg || !sd) continue;
      const mean = num(avg),
        deviation = num(sd);
      const namedMean = q.match(new RegExp("ortalama\\w*\\s*[:=]?\\s*" + number))?.[1];
      const namedSd = q.match(new RegExp("standart sapma\\w*\\s*[:=]?\\s*" + number))?.[1];
      if ((namedMean && num(namedMean) !== mean) || (namedSd && num(namedSd) !== deviation))
        continue;
      if (deviation <= 0)
        return grounded(
          c,
          "Standart sapma " + fmt(deviation) + ". Z puanı için pozitif standart sapma gerekir.",
        );
      const values = q
        .replace(/(?:ortalama\w*|standart sapma\w*)\s*[:=]?\s*-?\d+(?:[.,]\d+)?/g, "")
        .match(/-?\d+(?:[.,]\d+)?/g)
        ?.map(num);
      if (
        !values?.length ||
        values.length > 12 ||
        values.some((x) => !Number.isFinite((x - mean) / deviation))
      )
        continue;
      return grounded(
        c,
        "Ortalama " +
          fmt(mean) +
          ", standart sapma " +
          fmt(deviation) +
          ".\n" +
          values
            .map((x) => {
              const score = (x - mean) / deviation;
              return (
                "Hesaplanan Z(" +
                fmt(x) +
                ") = (" +
                fmt(x) +
                " − (" +
                fmt(mean) +
                ")) / " +
                fmt(deviation) +
                " = " +
                (score > 0 ? "+" : "") +
                fmt(score)
              );
            })
            .join("\n"),
      );
    }
    if (ranges && text.includes("ranj")) {
      const parts = text.split(/\b(?=(?:quiz|sinav|test|ornek|grup)\s*\d+)/);
      const results = quiz
        .map((name) => {
          const part = parts.find((s) => s.startsWith(name) && !/\d/.test(s.charAt(name.length)));
          const m = part?.match(
            new RegExp("ranj\\s*[:=]?\\s*" + number + "\\s*-\\s*" + number + "\\s*=\\s*" + number),
          );
          if (
            !m ||
            num(m[1]!) < num(m[2]!) ||
            Math.abs(num(m[1]!) - num(m[2]!) - num(m[3]!)) > 1e-8
          )
            return;
          return {
            name: name[0]!.toUpperCase() + name.slice(1),
            value: num(m[3]!),
            expression: m[1] + " − " + m[2] + " = " + m[3],
          };
        })
        .filter((r) => !!r);
      if (results.length !== quiz.length) continue;
      const sorted = results.slice().sort((a, b) => b.value - a.value);
      const high = sorted[0]!,
        low = sorted.at(-1)!;
      return grounded(
        c,
        results.map((r) => r.name + " ranjı · " + r.expression).join("\n") +
          "\nHesaplanan fark · " +
          fmt(high.value) +
          " − " +
          fmt(low.value) +
          " = " +
          fmt(high.value - low.value) +
          (/puan/.test(text) ? " puan" : "") +
          ". " +
          (high.value === low.value ? "Ranjlar eşit." : high.name + " daha büyük."),
      );
    }
    if (
      (/[|;\t]/.test(body) || q.includes("tablo")) &&
      /tablo|ortalama|ranj|fark|toplam|en |yuzde degisim/.test(q)
    ) {
      const answer = table(q, c, body);
      if (answer) return answer;
    }
  }
  if (z || ranges) return missing;
}
