import { db } from "@/server/db";
import { AppError } from "@/server/auth/guards";
import { computeLocalEmbedding, cosineSimilarity } from "@/server/documents/chunker";
import type { PromptChunkContext } from "@/server/ai/prompts/notebook";

function lexicalOverlapScore(query: string, content: string): number {
  const qTokens = query
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  if (qTokens.length === 0) return 0;
  const hay = content.toLocaleLowerCase("tr-TR");
  const hits = qTokens.filter((tok) => hay.includes(tok)).length;
  return hits / qTokens.length;
}

export async function retrieveSelectedNotebookChunks(params: {
  notebookId: string;
  query?: string;
  topK?: number;
}): Promise<PromptChunkContext[]> {
  const topK = params.topK ?? 6;

  // Yalnızca kullanıcının aktif seçtiği (isSelected === true) kaynakların parçalarını getir
  const rawChunks = await db.sourceChunk.findMany({
    where: {
      notebookId: params.notebookId,
      source: {
        isSelected: true,
      },
    },
    orderBy: [{ sourceId: "asc" }, { chunkIndex: "asc" }],
    take: 180,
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
    // Özetleme modunda seçili kaynakların tamamından dengeli örneklem al
    const step = Math.max(1, Math.floor(rawChunks.length / topK));
    const sampled = rawChunks.filter((_, idx) => idx % step === 0).slice(0, topK);
    return sampled.map((c, idx) => ({
      refIndex: idx + 1,
      chunkId: c.id,
      sourceId: c.sourceId,
      sourceTitle: c.source.title,
      pageNumber: c.pageNumber,
      content: c.content,
    }));
  }

  const queryEmbedding = computeLocalEmbedding(query);
  const ranked = rawChunks
    .map((chunk) => {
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

      const cos = cosineSimilarity(queryEmbedding, vec);
      const lex = lexicalOverlapScore(query, chunk.content);
      const score = cos * 0.45 + lex * 0.55;
      return { chunk, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return ranked.map((item, idx) => ({
    refIndex: idx + 1,
    chunkId: item.chunk.id,
    sourceId: item.chunk.sourceId,
    sourceTitle: item.chunk.source.title,
    pageNumber: item.chunk.pageNumber,
    content: item.chunk.content,
  }));
}

