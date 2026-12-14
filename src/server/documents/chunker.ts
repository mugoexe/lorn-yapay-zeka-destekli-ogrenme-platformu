export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface DocumentChunkDraft {
  chunkIndex: number;
  pageNumber: number;
  content: string;
  embedding: number[];
}

const EMBEDDING_DIM = 64;

export function computeLocalEmbedding(text: string): number[] {
  const vec = new Array<number>(EMBEDDING_DIM).fill(0);
  const normalized = text
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();

  if (!normalized) {
    return vec;
  }

  const words = normalized.split(/\s+/).filter((w) => w.length >= 2);
  for (const word of words) {
    // Kelime + 3-gram karma (feature hashing) ile anlamsal yakınlık vektörü
    let h = 2166136261;
    for (let i = 0; i < word.length; i += 1) {
      h ^= word.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const bucket = Math.abs(h) % EMBEDDING_DIM;
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[bucket] = (vec[bucket] ?? 0) + sign * 1.5;

    for (let i = 0; i + 3 <= word.length; i += 1) {
      const trigram = word.slice(i, i + 3);
      let th = 5381;
      for (let k = 0; k < 3; k += 1) {
        th = (th * 33) ^ trigram.charCodeAt(k);
      }
      const tb = Math.abs(th) % EMBEDDING_DIM;
      vec[tb] = (vec[tb] ?? 0) + 0.5;
    }
  }

  let normSq = 0;
  for (const val of vec) {
    normSq += val * val;
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    return vec;
  }
  return vec.map((v) => Number((v / norm).toFixed(4)));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export function chunkDocumentPages(
  pages: readonly ExtractedPage[],
  targetSize: number = 800,
  overlap: number = 120,
): DocumentChunkDraft[] {
  const chunks: DocumentChunkDraft[] = [];
  const step = Math.max(200, targetSize - overlap);

  for (const page of pages) {
    const cleanPage = page.text
      .replace(/\u0000/g, "")
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!cleanPage) {
      continue;
    }

    if (cleanPage.length <= targetSize) {
      chunks.push({
        chunkIndex: chunks.length,
        pageNumber: page.pageNumber,
        content: cleanPage,
        embedding: computeLocalEmbedding(cleanPage),
      });
      continue;
    }

    let cursor = 0;
    while (cursor < cleanPage.length) {
      let end = Math.min(cleanPage.length, cursor + targetSize);
      if (end < cleanPage.length) {
        // Cümle veya paragraf sınırından böl
        const breakPos = Math.max(
          cleanPage.lastIndexOf("\n\n", end),
          cleanPage.lastIndexOf(". ", end),
          cleanPage.lastIndexOf("\n", end),
        );
        if (breakPos > cursor + Math.floor(targetSize * 0.45)) {
          end = breakPos + 1;
        }
      }

      const slice = cleanPage.slice(cursor, end).trim();
      if (slice.length > 0) {
        chunks.push({
          chunkIndex: chunks.length,
          pageNumber: page.pageNumber,
          content: slice,
          embedding: computeLocalEmbedding(slice),
        });
      }

      if (end >= cleanPage.length) {
        break;
      }
      cursor = Math.max(cursor + step, end - overlap);
    }
  }

  return chunks;
}

