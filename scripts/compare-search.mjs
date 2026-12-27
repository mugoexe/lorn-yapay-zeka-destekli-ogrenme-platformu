// Run with Node 22 from the project root. The archived Orama source remains external.
import { buildSync } from "esbuild";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const temp = mkdtempSync(join(tmpdir(), "lorn-search-"));
function load(name, source) {
  const outfile = join(temp, name + ".cjs");
  buildSync({
    stdin: { contents: source, resolveDir: process.cwd(), loader: "ts" },
    bundle: true,
    platform: "node",
    outfile,
  });
  return require(outfile);
}
const path = process.argv[2] ?? "../lorn-github-arsivi/depolar/orama/packages/orama/src/index.ts";
const orama = load("orama", "export * from " + JSON.stringify(path));
const old = process.env.BASELINE_FILE
  ? readFileSync(process.env.BASELINE_FILE, "utf8")
  : execFileSync("git", ["show", "1303916:src/server/documents/retriever.ts"], {
      encoding: "utf8",
    });
const newer = readFileSync("src/server/documents/retriever.ts", "utf8");
const original = load(
  "old",
  old.slice(old.indexOf("const BM25_K1"), old.indexOf("function sampleBalanced")) +
    "\nexport {computeBm25Scores as bm,tokenizeWithTurkishStem as tokens}",
);
const modern = load(
  "modern",
  'import {tokens} from "./src/server/documents/turkish";export {tokens};export * from "./src/server/documents/chunker";' +
    newer.slice(newer.indexOf("const BM25_K1"), newer.indexOf("function sampleBalanced")) +
    "\nexport {computeBm25Scores as bm}",
);
const rows = [
  [
    "Direnç",
    "akımın geçişini zorlaştırır",
    "dirençlerin",
    "direnc",
    "akımın geçişini zorlaştıran",
    "R=V/I",
  ],
  ["Gerilim", "potansiyel farkı gösterir", "gerilimde", "gerilim", "potansiyel fark", "U=W/Q"],
  [
    "İndüktans",
    "bobinin manyetik alanını etkiler",
    "indüktansın",
    "induktans",
    "bobinin manyetik alanı",
    "v=L*D",
  ],
  [
    "Kapasitans",
    "kondansatörde yük depolama",
    "kapasitansla",
    "kapasitans",
    "kondansatörde depolanan yük",
    "C=Q/V",
  ],
  ["Güç", "birim zamanda yapılan iş", "gücün", "guc", "birim zamanda iş", "P=V*I"],
  [
    "Özdirenç",
    "malzemenin akıma karşı özelliği",
    "özdirençlerde",
    "ozdirenc",
    "malzemenin akıma etkisi",
    "p=R*K",
  ],
  ["Frekans", "saniyedeki salınım sayısı", "frekansının", "frekans", "salınım sayısı", "f=1/T"],
  ["Sığa", "levha alanıyla doğru orantılı", "sığanın", "siga", "levha alanıyla ilişki", "Q=C*V"],
  [
    "Işınım",
    "elektromanyetik dalgalarla enerji aktarımı",
    "ışınımla",
    "isinim",
    "dalgalarla enerji",
    "E=h*f",
  ],
  ["Akım", "yüklerin iletkendeki hareketi", "akımdan", "akim", "iletkendeki yük hareketi", "I=Q/t"],
];
const docs = rows.map(([name, info, , , , formula], i) => ({
  id: "p" + i,
  content: name + " " + info + " " + formula,
}));
const db = orama.create({ schema: { content: "string" } });
for (const d of docs) orama.insert(db, d);
const vec = docs.map((d) => modern.computeLocalEmbedding(d.content));
const rank = (values) =>
  values
    .map((v, i) => ({ v, i }))
    .sort((a, b) => b.v - a.v)
    .map((r) => r.i);
const names = ["Alfa 1", "V3", "RRF", "Orama"];
const results = [];
for (const [i, [name, , suffix, ascii, desc, formula]] of rows.entries()) {
  for (const [k, q] of [name, suffix, ascii, desc, formula].entries()) {
    const times = [],
      lists = [];
    for (const model of [original, modern, null, orama]) {
      const start = performance.now();
      let order;
      if (model === orama)
        order = orama.search(db, { term: q, limit: 10 }).hits.map((h) => Number(h.id.slice(1)));
      else {
        const m = model ?? modern;
        const bm = m.bm(m.tokens(q), docs);
        const v = modern.computeLocalEmbedding(q);
        const cos = vec.map((e) => Math.max(0, modern.cosineSimilarity(e, v)));
        const r1 = rank(bm),
          r2 = rank(cos);
        order = rank(
          bm.map((score, j) =>
            model
              ? (0.65 * score) / Math.max(0.0001, ...bm) + 0.35 * cos[j]
              : 1 / (61 + r1.indexOf(j)) + 1 / (61 + r2.indexOf(j)),
          ),
        );
      }
      times.push(performance.now() - start);
      lists.push(order.indexOf(i) + 1);
    }
    results.push({
      group: ["Terim", "Ek", "ASCII", "Açıklama", "Formül"][k],
      q,
      target: name,
      lists,
      times,
    });
  }
}
let md =
  "# Türkçe arama deneyi\n\n10 sentetik ders parçası ve 50 etiketli sorgu. Aday sıralama aşamasını ölçer. Gerçek öğrenci performansı ve üretim gecikmesi bu ölçüme dahil değildir. Orama varsayılan tam metin ayarlarıyla, RRF ise V3 metin ve vektör sıralarını k=60 ile birleştirerek çalışır. Her yöntem için tek tur. Süreler ısınmayı içerir.\n\n| Yöntem | İlk sıra | İlk 5 | MRR | p95 ms |\n|---|---|---|---|---|\n";
for (const [i, name] of names.entries()) {
  const r = results.map((x) => x.lists[i]);
  md +=
    "| " +
    [
      name,
      r.filter((x) => x === 1).length,
      r.filter((x) => x > 0 && x <= 5).length,
      (r.reduce((a, x) => a + (x ? 1 / x : 0), 0) / 50).toFixed(3),
      results
        .map((x) => x.times[i])
        .sort((a, b) => a - b)[47]
        .toFixed(3),
    ].join(" | ") +
    " |\n";
}
md +=
  "\nSıfır, ilgili sayfanın bulunamadığını gösterir.\n\n| Grup | Sorgu | Hedef | Alfa 1 | V3 | RRF | Orama |\n|---|---|---|---|---|---|---|\n";
for (const r of results) md += "| " + [r.group, r.q, r.target, ...r.lists].join(" | ") + " |\n";
writeFileSync("ARAMA.md", md);
