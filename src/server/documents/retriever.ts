import { db } from "@/server/db";
import { AppError } from "@/server/auth/guards";
import { computeLocalEmbedding, cosineSimilarity } from "@/server/documents/chunker";
import type { PromptChunkContext } from "@/server/ai/prompts/notebook";

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const MAX_SCAN_CHUNKS = 2500; // ~1.000+ yoğun ders sayfası kapasitesi

function tokenizeWithTurkishStem(text: string): string[] {
  const words = text
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const tokens: string[] = [];
  for (const word of words) {
    tokens.push(word);
    // Türkçe çekim/yapım eklerine dayanıklılık için 5 karakterlik kök önekini de ekle
    if (word.length >= 6) {
      tokens.push(`#${word.slice(0, 5)}`);
    }
  }
  return tokens;
}

function computeBm25Scores(queryTokens: string[], docsTokens: string[][]): number[] {
  const docCount = docsTokens.length;
  if (docCount === 0 || queryTokens.length === 0) {
    return docsTokens.map(() => 0);
  }

  const uniqueQ = Array.from(new Set(queryTokens));
  const avgDocLen =
    docsTokens.reduce((acc, doc) => acc + doc.length, 0) / Math.max(1, docCount);

  const docFreq = new Map<string, number>();
  for (const qTok of uniqueQ) {
    let df = 0;
    for (const doc of docsTokens) {
      if (doc.includes(qTok)) df += 1;
    }
    docFreq.set(qTok, df);
  }

  return docsTokens.map((doc) => {
    const tfMap = new Map<string, number>();
    for (const tok of doc) {
      tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);
    }

    let score = 0;
    const dl = Math.max(1, doc.length);
    for (const qTok of uniqueQ) {
      const tf = tfMap.get(qTok) ?? 0;
      if (tf === 0) continue;
      const df = docFreq.get(qTok) ?? 0;
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
      const weight = qTok.startsWith("#") ? 0.65 : 1.0;
      const num = tf * (BM25_K1 + 1);
      const den = tf + BM25_K1 * (1 - BM25_B + BM25_B * (dl / Math.max(1, avgDocLen)));
      score += weight * idf * (num / den);
    }
    return score;
  });
}

function sampleBalancedAcrossSources<
  T extends { sourceId: string },
>(items: readonly T[], topK: number): T[] {
  const bySource = new Map<string, T[]>();
  for (const item of items) {
    const list = bySource.get(item.sourceId) ?? [];
    list.push(item);
    bySource.set(item.sourceId, list);
  }

  const groups = Array.from(bySource.values());
  if (groups.length <= 1) {
    const step = Math.max(1, Math.floor(items.length / topK));
    return items.filter((_, idx) => idx % step === 0).slice(0, topK);
  }

  const sampled: T[] = [];
  const perSource = Math.max(1, Math.ceil(topK / groups.length));
  for (const group of groups) {
    const step = Math.max(1, Math.floor(group.length / perSource));
    for (let i = 0; i < group.length && sampled.length < topK * 2; i += step) {
      sampled.push(group[i]!);
    }
  }
  return sampled.slice(0, topK);
}

export async function retrieveSelectedNotebookChunks(params: {
  notebookId: string;
  query?: string;
  topK?: number;
}): Promise<PromptChunkContext[]> {
  const topK = params.topK ?? 6;

  // Yalnızca kullanıcının aktif seçtiği (isSelected === true) kaynakların parçalarını getir (1.000+ sayfa kapasiteli)
  const rawChunks = await db.sourceChunk.findMany({
    where: {
      notebookId: params.notebookId,
      source: {
        isSelected: true,
      },
    },
    orderBy: [{ sourceId: "asc" }, { chunkIndex: "asc" }],
    take: MAX_SCAN_CHUNKS,
    select: {
      id: true,
      sourceId: true,
      chunkIndex: true,
      pageNumber: true,
      content: true,
      embeddingJson: true,
      source: {
        select: {
          title: true,
        },
      },
    },
  });

  if (rawChunks.length === 0) {
    throw new AppError(
      400,
      "NO_SELECTED_SOURCES",
      "En az bir aktif kaynak seçmelisiniz. Sol panelden kaynak ekleyip kutucuğunu işaretleyin.",
    );
  }

  const query = (params.query ?? "").trim();
  if (!query) {
    // Özetleme ve Studio modlarında seçili tüm kaynaklardan adil ve dengeli örneklem al
    const sampled = sampleBalancedAcrossSources(rawChunks, topK);
    return sampled.map((c, idx) => ({
      refIndex: idx + 1,
      chunkId: c.id,
      sourceId: c.sourceId,
      sourceTitle: c.source.title,
      pageNumber: c.pageNumber,
      content: c.content,
    }));
  }

  const queryTokens = tokenizeWithTurkishStem(query);
  const docsTokens = rawChunks.map((c) => tokenizeWithTurkishStem(c.content));
  const bm25Raw = computeBm25Scores(queryTokens, docsTokens);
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
      return { chunk, score: hybridScore, hasLexicalHit: (bm25Raw[idx] ?? 0) > 0 };
    })
    .sort((a, b) => b.score - a.score);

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

  return diversified.map((item, idx) => ({
    refIndex: idx + 1,
    chunkId: item.chunk.id,
    sourceId: item.chunk.sourceId,
    sourceTitle: item.chunk.source.title,
    pageNumber: item.chunk.pageNumber,
    content: item.chunk.content,
  }));
}
