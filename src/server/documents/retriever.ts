import { isRelation, supplements } from "../ai/relations";
import { plain } from "../ai/passage";
import { semanticScores } from "./semantic";
import { tokens, fold } from "./turkish";
import { db } from "@/server/db";
import { AppError } from "@/server/auth/guards";
import { computeLocalEmbedding, cosineSimilarity } from "@/server/documents/chunker";
import type { PromptChunkContext } from "@/server/ai/prompts/notebook";

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const MAX_SCAN_CHUNKS = 2500; // ~1.000+ yoğun ders sayfası kapasitesi

export function computeBm25Scores(
  queryTokens: string[],
  docs: { content: string }[],
  tokenize = tokens,
): number[] {
  const terms = new Set(queryTokens);
  const df = new Map<string, number>();
  let totalLength = 0;
  const counts = docs.map(({ content }) => {
    let length = 0;
    const hits = new Map<string, number>();
    function count(term: string) {
      length++;
      if (terms.has(term)) hits.set(term, (hits.get(term) ?? 0) + 1);
    }
    for (const t of tokenize(content)) count(t);
    for (const term of hits.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    totalLength += length;
    return { length, hits };
  });
  const average = Math.max(1, totalLength / docs.length);
  return counts.map(({ length, hits }) => {
    const normal = BM25_K1 * (1 - BM25_B + (BM25_B * length) / average);
    let score = 0;
    for (const [term, tf] of hits) {
      const freq = df.get(term)!;
      const idf = Math.log(1 + (docs.length - freq + 0.5) / (freq + 0.5));
      score +=
        ((term.startsWith("=")
          ? 4
          : term.startsWith("@")
            ? 0.12
            : term.startsWith("#")
              ? 0.5
              : term.startsWith("~")
                ? 0.6
                : 1) *
          idf *
          (tf * (BM25_K1 + 1))) /
        (tf + normal);
    }
    return score;
  });
}

function sampleBalancedAcrossSources<T extends { sourceId: string }>(
  items: readonly T[],
  topK: number,
): T[] {
  const bySource = new Map<string, T[]>();
  for (const item of items) {
    const list = bySource.get(item.sourceId) ?? [];
    list.push(item);
    bySource.set(item.sourceId, list);
  }

  const groups = Array.from(bySource.values());
  const sampled: T[] = [];
  // Round-robin allocation keeps a short source from being crowded out.
  const allocations = groups.map(() => 0);
  let left = Math.min(topK, items.length);
  while (left > 0) {
    for (const [i, group] of groups.entries()) {
      if (left && allocations[i]! < group.length) {
        allocations[i] = allocations[i]! + 1;
        left--;
      }
    }
  }
  for (const [i, group] of groups.entries()) {
    const n = allocations[i]!;
    for (let j = 0; j < n; j++)
      sampled.push(group[n === 1 ? 0 : Math.round((j * (group.length - 1)) / (n - 1))]!);
  }
  return sampled;
}

export async function retrieveSelectedNotebookChunks(params: {
  notebookId: string;
  query?: string;
  topK?: number;
  semantic?: boolean;
  signal?: AbortSignal;
  sections?: boolean;
  whole?: boolean;
}): Promise<PromptChunkContext[]> {
  const topK = Math.max(1, Math.trunc(params.topK ?? 6));
  const query = (params.query ?? "").trim();
  const where = {
    notebookId: params.notebookId,
    source: { notebookId: params.notebookId, isSelected: true },
  };
  const orderBy = [{ sourceId: "asc" as const }, { chunkIndex: "asc" as const }];
  const headings = new Map<string, string>();
  let ids: string[] | undefined;
  let sampled = false;
  if (!query && !params.whole) {
    const entries: { id: string; sourceId: string; heading: boolean }[] = [];
    let cursor: string | undefined;
    let previous = "",
      section = "";
    while (true) {
      const batch: { id: string; sourceId: string; content?: string }[] =
        await db.sourceChunk.findMany({
          where,
          orderBy,
          take: 500,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
          select: { id: true, sourceId: true, content: !!params.sections },
        });
      for (const row of batch) {
        if (row.sourceId !== previous) {
          section = "";
          previous = row.sourceId;
        }
        const heading = row.content
          ?.match(
            /^(?:#{1,4}\s+|(?:bölüm|ünite|chapter|ders)\s+\d+|\d+(?:\.\d+)*[.)]\s+)[^\n]{0,78}/imu,
          )?.[0]
          ?.replace(/^#+\s*/, "");
        if (heading) section = heading;
        if (section) headings.set(row.id, section);
        entries.push({ id: row.id, sourceId: row.sourceId, heading: !!heading });
      }
      if (batch.length < 500) break;
      cursor = batch.at(-1)!.id;
    }
    sampled = entries.length > topK;
    const starters = entries.filter((e) => e.heading);
    const mandatory = new Set(sampleBalancedAcrossSources(starters, topK).map((e) => e.id));
    ids = [
      ...mandatory,
      ...sampleBalancedAcrossSources(
        entries.filter((e) => !mandatory.has(e.id)),
        topK - mandatory.size,
      ).map((e) => e.id),
    ];
  }
  const rawChunks = await db.sourceChunk.findMany({
    where: ids ? { ...where, id: { in: ids } } : where,
    orderBy,
    take: !query && params.whole ? undefined : ids ? topK : MAX_SCAN_CHUNKS,
    select: {
      id: true,
      sourceId: true,
      pageNumber: true,
      content: true,
      embeddingJson: Boolean(query),
      source: { select: { title: true, contentHash: true, sourceType: true, storagePath: true } },
    },
  });
  // Long books: scan the remaining pages in bounded batches and retain the best lexical candidates.
  if (query && rawChunks.length === MAX_SCAN_CHUNKS) {
    const terms = new Set(tokens(query));
    const weight = (text: string) =>
      [...new Set(tokens(text))].reduce((s, t) => s + (terms.has(t) ? 1 : 0), 0);
    let cursor = rawChunks.at(-1)!.id;
    let best: { id: string; score: number }[] = [];
    while (true) {
      const batch = await db.sourceChunk.findMany({
        where,
        orderBy,
        cursor: { id: cursor },
        skip: 1,
        take: 500,
        select: { id: true, content: true },
      });
      best = best
        .concat(
          batch.map((r) => ({ id: r.id, score: weight(r.content) })).filter((x) => x.score > 0),
        )
        .sort((a, b) => b.score - a.score)
        .slice(0, 100);
      if (batch.length < 500) break;
      cursor = batch[batch.length - 1]!.id;
    }
    if (best.length)
      rawChunks.push(
        ...(await db.sourceChunk.findMany({
          where: { ...where, id: { in: best.map((x) => x.id) } },
          select: {
            id: true,
            sourceId: true,
            pageNumber: true,
            content: true,
            embeddingJson: true,
            source: {
              select: { title: true, contentHash: true, sourceType: true, storagePath: true },
            },
          },
        })),
      );
  }
  if (rawChunks.length === 0) {
    throw new AppError(
      400,
      "NO_SELECTED_SOURCES",
      "En az bir aktif kaynak seçmelisiniz. Sol panelden kaynak ekleyip kutucuğunu işaretleyin.",
    );
  }

  if (!query) {
    return rawChunks.map((c, idx) => ({
      refIndex: idx + 1,
      chunkId: c.id,
      section: headings.get(c.id),
      sampled,
      version: c.source.contentHash,
      pdf: c.source.sourceType === "PDF" && !!c.source.storagePath,
      sourceId: c.sourceId,
      sourceTitle: c.source.title,
      pageNumber: c.pageNumber,
      content: c.content,
    }));
  }

  const queryTokens = tokens(query);
  const bm25Raw = computeBm25Scores(queryTokens, rawChunks);
  const maxBm25 = Math.max(0.0001, ...bm25Raw);

  const queryEmbedding = computeLocalEmbedding(query);
  const scored = rawChunks
    .map((chunk, idx) => {
      let vec: number[] = [];
      if (chunk.embeddingJson) {
        try {
          vec = JSON.parse(chunk.embeddingJson) as number[];
        } catch {
          vec = [];
        }
      }
      if (vec.length === 0) {
        vec = computeLocalEmbedding(chunk.content);
      }

      const cos = Math.max(0, cosineSimilarity(queryEmbedding, vec));
      const bm25Norm = (bm25Raw[idx] ?? 0) / maxBm25;
      const hybridScore = bm25Norm * 0.65 + cos * 0.35;
      return { chunk, similarity: 0, score: hybridScore, hasLexicalHit: (bm25Raw[idx] ?? 0) > 0 };
    })
    .sort((a, b) => b.score - a.score);

  // Rerank lexical leaders and a spread of passages without sending documents off-device.
  if (process.env.LORN_NOTEBOOK_AI === "1" && params.semantic !== false) {
    const candidates = [
      ...new Set([
        ...scored.slice(0, 24),
        ...Array.from({ length: 12 }, (_, i) => scored[Math.floor((i * scored.length) / 12)]!),
      ]),
    ];
    const similarities = await semanticScores(
      query,
      candidates.map((c) => c.chunk.content),
      params.signal,
    );
    if (similarities.length) {
      for (const item of scored) item.score *= 0.45;
      candidates.forEach((item, i) => {
        item.similarity = similarities[i]!;
        item.score += 0.55 * Math.max(0, item.similarity);
      });
      scored.sort((a, b) => b.score - a.score);
    }
  }
  // Give exact glossary entries priority over examples repeating one of two concepts.
  const normalized = (s: string) =>
    fold(s.toLocaleLowerCase("tr"))
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim();
  const question = " " + normalized(query) + " ";
  if (/\b(?:nedir|acikla\w*|anlat\w*|iliski\w*|fark\w*|karsilastir\w*|ne demek)\b/.test(question)) {
    const definitions = new Set(
      scored.filter(({ chunk }) => {
        const lines = chunk.content.split(/\n+/, 6);
        const marker = lines.findIndex((line) =>
          /^(?:nedir|tanimi?|ne demek)(?: \d+)?$/.test(normalized(line)),
        );
        if (marker < 1) return false;
        const prev = normalized(lines[marker - 1]!);
        const title =
          prev.startsWith("teknik kavram ") && marker > 1 ? normalized(lines[marker - 2]!) : prev;
        return title.length >= 2 && question.includes(" " + title + " ");
      }),
    );
    scored.sort((a, b) => Number(definitions.has(b)) - Number(definitions.has(a)));
  }
  // Çoklu kaynak çeşitliliği (MMR-lite): Tek bir kaynağın tüm bağlam penceresini domine etmesini önle
  const sourceCounts = new Map<string, number>();
  const maxPerSource = Math.max(2, Math.ceil(topK * 0.65));
  const diversified: typeof scored = [];

  for (const candidate of scored) {
    if (diversified.length >= topK) break;
    const used = sourceCounts.get(candidate.chunk.sourceId) ?? 0;
    if (used < maxPerSource) {
      diversified.push(candidate);
      sourceCounts.set(candidate.chunk.sourceId, used + 1);
    }
  }
  for (const candidate of scored) {
    if (diversified.length >= topK) break;
    if (!diversified.includes(candidate)) {
      diversified.push(candidate);
    }
  }

  // Give each clause and source a small local evidence budget. Keep external prompts bounded.
  const clauses = query
    .split(/\s+(?:ve|ayrıca|ile)\s+|[?]/iu)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6)
    .slice(0, 5);
  if (topK >= 20 && clauses.length > 1) {
    const bySource = new Map<string, typeof scored>();
    for (const item of scored) {
      const id = item.chunk.sourceId;
      const list = bySource.get(id) ?? [];
      list.push(item);
      bySource.set(id, list);
    }
    for (const part of clauses) {
      const terms = tokens(part);
      for (const group of [...bySource.values()].slice(0, 12)) {
        const scores = computeBm25Scores(
          terms,
          group.map((r) => r.chunk),
        );
        const shortlist = group
          .map((item, i) => ({ item, rank: scores[i]! }))
          .filter((r) => r.rank > 0)
          .sort((a, b) => b.rank - a.rank);
        for (const { item } of shortlist.slice(0, 2)) {
          if (!diversified.includes(item) && diversified.length < 60) diversified.push(item);
        }
      }
    }
  }
  const normalizedQuestion = plain(query);
  if (topK >= 20 && isRelation(normalizedQuestion)) {
    const candidates = scored
      .map((row) => ({ row, score: supplements(normalizedQuestion, row.chunk.content) }))
      .filter((r) => r.score >= 4)
      .sort((a, b) => b.score - a.score);
    const perSource = new Map<string, number>();
    for (const { row } of candidates) {
      if (diversified.length >= 60) break;
      const id = row.chunk.sourceId;
      if (diversified.includes(row) || (perSource.get(id) ?? 0) >= 8) continue;
      diversified.push(row);
      perSource.set(id, (perSource.get(id) ?? 0) + 1);
    }
  }
  return diversified.map((item, idx) => ({
    refIndex: idx + 1,
    chunkId: item.chunk.id,
    similarity: item.similarity,
    version: item.chunk.source.contentHash,
    pdf: item.chunk.source.sourceType === "PDF" && !!item.chunk.source.storagePath,
    sourceId: item.chunk.sourceId,
    sourceTitle: item.chunk.source.title,
    pageNumber: item.chunk.pageNumber,
    content: item.chunk.content,
  }));
}
