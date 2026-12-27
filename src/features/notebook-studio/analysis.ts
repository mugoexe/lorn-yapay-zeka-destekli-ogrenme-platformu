import { readTables } from "@/server/ai/table-tools";
import { z } from "zod";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { assertNotebookReadAccess, AppError } from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { readingRows } from "@/server/ai/evidence";
import { lexicalMatches, words } from "@/server/documents/turkish";
import { sanitizeUntrustedChunkText as clean } from "@/server/ai/prompts/notebook";

const run = promisify(execFile);
const graphSchema = z.object({
  kind: z.enum(["bar", "line", "pie"]),
  unit: z.string(),
  points: z
    .array(
      z.object({
        label: z.string().optional(),
        value: z.number().finite(),
        exact: z.boolean().optional(),
        color: z
          .string()
          .regex(/^#[a-f0-9]{6}$/i)
          .optional(),
      }),
    )
    .min(2)
    .max(40),
  axis: z.tuple([z.number(), z.number()]).optional(),
  ticks: z.number().optional(),
  exact: z.boolean(),
});
export type PdfChart = z.infer<typeof graphSchema>;
let graphJobs = 0;
async function readGraph(file: string, page: number) {
  if (graphJobs >= 2)
    throw new AppError(429, "CHART_BUSY", "Grafik okuyucu meşgul. Lütfen tekrar deneyin.");
  graphJobs++;
  try {
    const script = path.join(
      process.env.LORN_APP_ROOT ?? process.cwd(),
      "scripts",
      "read-chart.py",
    );
    const { stdout } = await run("python3", ["-I", script, file, String(page)], {
      timeout: 25000,
      maxBuffer: 256000,
    });
    const data: unknown = JSON.parse(stdout);
    return data === null ? null : graphSchema.parse(data);
  } finally {
    graphJobs--;
  }
}
const schema = z
  .object({
    notebookId: z.string().min(1),
    left: z.string().min(1),
    others: z.array(z.string().min(1)).max(10).default([]),
    right: z.string().min(1).optional(),
    page: z.number().int().positive().max(100000).default(1),
    topic: z.string().trim().max(100).default(""),
  })
  .strict();
export function tables(text: string) {
  const numeric = readTables(text).find((t) => t.rows.length >= 2);
  if (numeric && !numeric.bad) {
    const { columns, rows } = numeric;
    return {
      labels: [numeric.label, ...columns.map((c) => c.name)],
      rows: rows.map((r) => [
        r.label,
        ...r.values.map((v) =>
          v.toLocaleString("tr", { useGrouping: false, maximumFractionDigits: 8 }),
        ),
      ]),
      metrics: columns.map((c) => {
        const values = rows.map((r) => r.values[c.index]!);
        const min = Math.min(...values),
          max = Math.max(...values);
        return {
          label: c.name,
          values,
          unit: c.unit,
          min,
          max,
          delta: Number((values.at(-1)! - values[0]!).toFixed(6)),
          lowest: rows[values.indexOf(min)]!.label,
          highest: rows[values.indexOf(max)]!.label,
        };
      }),
    };
  }
  if (numeric?.bad) return null;
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !/^[|:\s-]+$/.test(s));
  for (let start = 0; start < lines.length - 2; start++) {
    const first = lines[start]!;
    const sep = first.includes("|")
      ? /\|/
      : first.includes(";")
        ? /;/
        : first.includes("\t")
          ? /\t+/
          : first.includes(",")
            ? /,/
            : /\s{2,}/;
    const cells = (s: string) =>
      s
        .replace(/^\||\|$/g, "")
        .split(sep)
        .map((x) => x.trim());
    const labels = cells(first);
    if (labels.length < 2 || labels.length > 12 || labels.some((x) => !x)) continue;
    const rows: string[][] = [];
    for (const line of lines.slice(start + 1, start + 102)) {
      const row = cells(line);
      if (row.length !== labels.length) break;
      rows.push(row);
    }
    if (rows.length < 2) continue;
    const metrics = labels.flatMap((label, index) => {
      if (!index) return [];
      const column = rows.map((row) => row[index]!);
      if (
        !column.every((v) => /^-?\d{1,12}([.,]\d+)?%?$/.test(v)) ||
        new Set(column.map((v) => v.endsWith("%"))).size > 1
      )
        return [];
      const values = column.map((v) => Number(v.replace("%", "").replace(",", ".")));
      const min = Math.min(...values),
        max = Math.max(...values);
      return [
        {
          label,
          values,
          unit: column[0]!.endsWith("%") ? "%" : "",
          min,
          max,
          delta: Number((values.at(-1)! - values[0]!).toFixed(6)),
          lowest: rows[values.indexOf(min)]![0]!,
          highest: rows[values.indexOf(max)]![0]!,
        },
      ];
    });
    if (metrics.length) return { labels, rows: rows.slice(0, 101), metrics };
  }
  return null;
}
// Estimate relative heights only for filled, similarly wide vertical bars on one baseline.
export function bars(pgm: Buffer) {
  const header = pgm
    .subarray(0, 80)
    .toString("ascii")
    .match(/^P5\s+(\d+)\s+(\d+)\s+255\s/);
  if (!header) return [];
  const w = Number(header[1]),
    h = Number(header[2]),
    off = header[0].length;
  if (!w || !h || w * h > 3000000 || pgm.length < off + w * h) return [];
  type Bar = { x: number; width: number; base: number; height: number };
  const runs: Bar[] = [];
  for (let x = 0; x < w; x++) {
    let streak = 0,
      height = 0,
      base = 0;
    for (let y = 0; y < h; y++) {
      streak = pgm[off + y * w + x]! < 195 ? streak + 1 : 0;
      if (streak > height) {
        height = streak;
        base = y;
      }
    }
    if (height < Math.max(18, h * 0.04)) continue;
    const prev = runs.at(-1);
    if (
      prev &&
      prev.x + prev.width === x &&
      Math.abs(prev.base - base) <= 2 &&
      Math.abs(prev.height - height) <= 2
    )
      prev.width++;
    else runs.push({ x, width: 1, height, base });
  }
  const wide = runs.filter((b) => b.width >= Math.max(9, w * 0.012) && b.width < w * 0.35);
  const group =
    wide
      .map((b) =>
        wide.filter(
          (c) => Math.abs(c.base - b.base) <= 4 && Math.abs(c.width - b.width) < b.width * 0.25,
        ),
      )
      .sort((a, b) => b.length - a.length)[0] ?? [];
  if (group.length < 2 || group.length > 30) return [];
  const high = Math.max(...group.map((b) => b.height));
  return group.map((b) => Math.round((100 * b.height) / high));
}
const filler = new Set(
  "hakkında önemi olduğu olduğunu bilgi belirtir belirten daha gelen doğrudan alan ancak arasında arasındaki aynı belirli bunlar birlikte içinde sonra önce işte burada ayrıca edilir olarak kullanılır olabilir olması üzere genel bütün diğer sadece farklı bilgiler sonucu hafta ders şekilde kadar elde tarafından ölçümleri aşağıdaki edilirken değer yapılan olanlar verilen sağlar varsa yapılır kullanılan".split(
    " ",
  ),
);
const terms = (text: string) => [
  ...new Set(
    words(text).filter(
      (w) =>
        (w.length >= 4 || (/^[a-z]{3}$/.test(w) && text.includes(w.toUpperCase()))) &&
        !filler.has(w) &&
        !/^\d+$/.test(w),
    ),
  ),
];
export async function analyzeNotebook(raw: unknown, actor: AuthenticatedActor) {
  const { notebookId, left, right, topic, page, others } = schema.parse(raw);
  await assertNotebookReadAccess(notebookId, actor);
  if (!checkRateLimit("analysis:" + actor.id, 24, 60000).allowed)
    throw new AppError(429, "LIMIT", "Lütfen biraz bekleyin.");
  if (left === right) throw new AppError(400, "SAME", "İki farklı kaynak seçin.");
  const ids = right ? [...new Set([left, right, ...others])] : [left];
  const sources = await db.notebookSource.findMany({
    where: { notebookId, id: { in: ids }, isSelected: true },
    select: { id: true, title: true, storagePath: true, sourceType: true, contentHash: true },
  });
  if (sources.length !== ids.length)
    throw new AppError(404, "SOURCE", "Kaynak bulunamadı veya seçili değil.");
  const items = await Promise.all(
    ids.map(async (id) => {
      const s = sources.find((v) => v.id === id)!;
      const chunks = await db.sourceChunk.findMany({
        where: { notebookId, sourceId: id, ...(!right ? { pageNumber: page } : {}) },
        orderBy: { chunkIndex: "asc" },
        take: 501,
        select: { id: true, pageNumber: true, content: true },
      });
      const rows = chunks.slice(0, 500).map((c) => ({
        ...c,
        content: clean(c.content),
        score: topic
          ? lexicalMatches(c.content, topic)
          : Number(/(?:nedir\?|tanım|denir\.|olarak tanımlanır|deneyin amacı)/iu.test(c.content)) *
              3 +
            Number(/.{35,}[.!]/u.test(c.content)) +
            Number(c.content.length >= 100),
      }));
      const best = [...rows].sort((a, b) => b.score - a.score)[0];
      if (!best) throw new AppError(404, "PAGE", "Bu sayfada okunabilir kaynak bulunamadı.");
      let text = "";
      for (const row of rows) {
        let overlap = 0;
        if (!right && text)
          for (let n = Math.min(120, row.content.length); n >= 16; n--) {
            if (text.endsWith(row.content.slice(0, n))) {
              overlap = n;
              break;
            }
          }
        text += (overlap ? "" : "\n") + row.content.slice(overlap);
      }
      const weight = (s: string) =>
        topic
          ? lexicalMatches(s, topic)
          : Number(/[.!]$/.test(s)) * 2 +
            Number(s.length > 34) -
            Number(/^(?:hafta|yzp\d|teknik kavram)/iu.test(s)) * 4;
      const lines = readingRows(best.content)
        .filter((line) => !topic || lexicalMatches(line, topic) > 0)
        .sort((a, b) => weight(b) - weight(a));
      const excerpt = topic && !best.score ? "" : lines.slice(0, 2).join(" ").slice(0, 360);
      return {
        id,
        title: s.title,
        page: best.pageNumber,
        excerpt,
        text,
        terms: terms(topic || ids.length >= 3 ? excerpt : text),
        limited: chunks.length > 500,
        href:
          s.sourceType === "PDF" && s.storagePath
            ? "/api/source/" +
              best.id +
              "?v=" +
              s.contentHash +
              "&p=" +
              best.pageNumber +
              "#page=" +
              best.pageNumber
            : null,
      };
    }),
  );
  const a = items[0]!,
    b = items[1];
  if (b) {
    const counts = new Map<string, number>();
    for (const item of items)
      for (const term of item.terms) counts.set(term, (counts.get(term) ?? 0) + 1);
    const bt = new Set(b.terms);
    const diffs: string[] = [];
    const values = (text: string) =>
      Array.from(
        text.matchAll(
          /(-?\d+(?:[.,]\d+)?)\s*(%|kg|km|cm|mm|mg|litre|metre|derece|saat|dakika|saniye|puan|öğrenci|kişi|ton|gram|tl|adet)(?!\p{L})/giu,
        ),
        (m) => ({ unit: m[2]!.toLocaleLowerCase("tr"), v: Number(m[1]!.replace(",", ".")) }),
      );
    const av = values(a.excerpt),
      bv = values(b.excerpt);
    if (items.length === 2)
      for (const x of av) {
        const matches = bv.filter((y) => y.unit === x.unit);
        if (
          matches.length === 1 &&
          av.filter((y) => y.unit === x.unit).length === 1 &&
          a.terms.some((t) => bt.has(t))
        ) {
          const diff = matches[0]!.v - x.v;
          diffs.push(
            "İkinci − ilk · " +
              (diff > 0 ? "+" : "") +
              diff.toLocaleString("tr-TR") +
              " " +
              (x.unit === "%" ? "yüzde puan" : x.unit),
          );
        }
      }
    return {
      diffs,
      kind: "compare" as const,
      common: [...counts]
        .filter(([, n]) => n > 1)
        .map(([t]) => t)
        .sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b, "tr"))
        .slice(0, 12),
      sources: items.map(({ title, limited, page, href, excerpt, terms }) => ({
        title,
        limited,
        page,
        href,
        excerpt,
        unique: terms.filter((t) => counts.get(t) === 1).slice(0, 8),
        numbers: excerpt.match(/\d+(?:[.,]\d+)?%?/g) ?? [],
      })),
    };
  }
  let graph: PdfChart | null = null,
    graphError = false;
  let table = tables(a.text),
    columns: number[] = [];
  const source = sources[0]!;
  const name = source.storagePath;
  if (source.sourceType === "PDF" && name && path.basename(name) === name) {
    const file = path.join(
      process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
      "uploads",
      name,
    );
    if (
      createHash("sha256")
        .update(await readFile(file))
        .digest("hex") !== source.contentHash
    )
      throw new AppError(409, "STALE", "Dosyanın sürümü değişti.");
    const args = ["-f", String(page), "-l", String(page)];
    const options = { timeout: 12000, maxBuffer: 4_000_000 };
    const layout = await run("pdftotext", [...args, "-layout", file, "-"], options);
    table = tables(layout.stdout) ?? table;
    try {
      graph = await readGraph(file, page);
    } catch (e) {
      if (e instanceof AppError) throw e;
      graphError = true;
    }
    if (!graph) {
      const image = await run(
        "pdftoppm",
        [...args, "-scale-to", "1400", "-singlefile", "-gray", file],
        { ...options, encoding: "buffer" },
      );
      columns = bars(image.stdout);
    }
  }
  return {
    kind: "data" as const,
    title: a.title,
    page,
    href: a.href,
    table,
    columns,
    graph,
    graphError,
  };
}
