import { readScans } from "./ocr";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { extractText } from "unpdf";
import { getEnv } from "@/server/env";
import { AppError } from "@/server/auth/guards";
import {
  chunkDocumentPages,
  type DocumentChunkDraft,
  type ExtractedPage,
} from "@/server/documents/chunker";

const PDF_MAGIC_PREFIX = Buffer.from("%PDF-", "ascii"); // 25 50 44 46 2D
const ALLOWED_EXTENSIONS = new Set([".pdf", ".txt", ".md"]);

export interface IngestedDocumentResult {
  title: string;
  sourceType: "PDF" | "TEXT" | "URL" | "YOUTUBE";
  sourceUrl?: string | null;
  mimeType: string;
  byteSize: number;
  pageCount: number;
  ocrPages?: number[];
  contentHash: string;
  storagePath: string | null;
  chunks: DocumentChunkDraft[];
}

export function hasValidPdfMagicBytes(buffer: Buffer): boolean {
  if (buffer.byteLength < PDF_MAGIC_PREFIX.byteLength) {
    return false;
  }
  return buffer.subarray(0, PDF_MAGIC_PREFIX.byteLength).equals(PDF_MAGIC_PREFIX);
}

function getPrivateUploadDirectory(): string {
  // Web kökünün (public/) dışında izole depolama dizini
  return path.join(process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"), "uploads");
}

function extractFallbackPdfLiterals(buffer: Buffer): string {
  const rawLatin = buffer.toString("utf8");
  const matches = Array.from(rawLatin.matchAll(/\(([^()]{3,400})\)\s*Tj/g));
  return matches
    .map((m) => m[1]?.trim() ?? "")
    .filter(Boolean)
    .join("\n");
}

async function extractPagesFromPdfBuffer(
  buffer: Buffer,
  file: string,
  ocrPages: number[],
): Promise<ExtractedPage[]> {
  try {
    const { text, totalPages } = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    });
    const pageArray = Array.isArray(text) ? text : [String(text ?? "")];
    const missing = pageArray.flatMap((text, i) => (text?.trim() ? [] : [i + 1]));
    if (missing.length) {
      const scans = await readScans(file, missing);
      for (const [page, text] of scans) {
        pageArray[page - 1] = text;
        ocrPages.push(page);
      }
    }
    const pages: ExtractedPage[] = pageArray
      .map((pageText, idx) => ({
        pageNumber: idx + 1,
        text: (pageText ?? "").trim(),
      }))
      .filter((p) => p.text.length > 0);

    if (pages.length > 0) {
      return pages;
    }

    const fallback = extractFallbackPdfLiterals(buffer);
    if (fallback.length > 0) {
      return [{ pageNumber: 1, text: fallback }];
    }

    if (totalPages >= 0) {
      throw new AppError(
        422,
        "EMPTY_PDF_TEXT",
        "Yüklenen PDF dosyasında okunabilir metin katmanı bulunamadı.",
      );
    }
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    const fallback = extractFallbackPdfLiterals(buffer);
    if (fallback.length > 0) {
      return [{ pageNumber: 1, text: fallback }];
    }
    throw new AppError(
      400,
      "CORRUPT_PDF",
      "PDF dosyası ayrıştırılamadı; dosya bozuk veya şifreli olabilir.",
    );
  }

  throw new AppError(422, "EMPTY_PDF_TEXT", "PDF içeriği boş.");
}

function splitPlainTextIntoLogicalPages(
  rawText: string,
  charsPerPage: number = 2200,
): ExtractedPage[] {
  const cleaned = rawText.replace(/\u0000/g, "").trim();
  if (!cleaned) {
    throw new AppError(422, "EMPTY_DOCUMENT", "Belge içeriği boş olamaz.");
  }

  const pages: ExtractedPage[] = [];
  let offset = 0;
  let pageNo = 1;
  while (offset < cleaned.length) {
    const slice = cleaned.slice(offset, offset + charsPerPage).trim();
    if (slice) {
      pages.push({ pageNumber: pageNo, text: slice });
      pageNo += 1;
    }
    offset += charsPerPage;
  }
  return pages;
}

export async function ingestUploadedFileBuffer(params: {
  originalFilename: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<IngestedDocumentResult> {
  const env = getEnv();
  const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;

  if (params.buffer.byteLength === 0) {
    throw new AppError(400, "EMPTY_FILE", "Boş dosya yüklenemez.");
  }

  if (params.buffer.byteLength > maxBytes) {
    throw new AppError(
      413,
      "FILE_TOO_LARGE",
      `Dosya boyutu izin verilen ${env.MAX_UPLOAD_MB} MB sınırını aşıyor.`,
    );
  }

  const cleanFilename = path.basename(params.originalFilename).trim();
  const ext = path.extname(cleanFilename).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      400,
      "UNSUPPORTED_EXTENSION",
      "Yalnızca .pdf, .txt ve .md uzantılı ders belgeleri yüklenebilir.",
    );
  }

  const isPdf = ext === ".pdf" || params.mimeType === "application/pdf";
  if (isPdf && !hasValidPdfMagicBytes(params.buffer)) {
    throw new AppError(
      400,
      "INVALID_PDF_SIGNATURE",
      "Güvenlik uyarısı: Dosya geçerli bir PDF imzası (%PDF-) taşımıyor.",
    );
  }

  const contentHash = crypto.createHash("sha256").update(params.buffer).digest("hex");
  const uploadDir = getPrivateUploadDirectory();
  await fs.mkdir(uploadDir, { recursive: true });

  const safeStoredName = `${crypto.randomUUID()}${ext}`;
  const fullStoragePath = path.join(uploadDir, safeStoredName);
  await fs.writeFile(fullStoragePath, params.buffer);

  const ocrPages: number[] = [];
  try {
    const pages = isPdf
      ? await extractPagesFromPdfBuffer(params.buffer, fullStoragePath, ocrPages)
      : splitPlainTextIntoLogicalPages(params.buffer.toString("utf8"));

    const chunks = chunkDocumentPages(pages, 800, 120);
    if (chunks.length === 0) {
      throw new AppError(422, "NO_TEXT_CHUNKS", "Belgeden anlamlı metin parçası çıkarılamadı.");
    }

    return {
      title: cleanFilename.slice(0, 140),
      sourceType: isPdf ? "PDF" : "TEXT",
      mimeType: isPdf ? "application/pdf" : "text/plain",
      byteSize: params.buffer.byteLength,
      pageCount: pages.at(-1)?.pageNumber ?? pages.length,
      ocrPages,
      contentHash,
      storagePath: safeStoredName,
      chunks,
    };
  } catch (error) {
    await fs.unlink(fullStoragePath).catch(() => {});
    throw error;
  }
}

export function ingestPastedTextOrUrlSource(params: {
  title: string;
  content: string;
  sourceType: "TEXT" | "URL";
}): IngestedDocumentResult {
  const cleanTitle = params.title.trim().slice(0, 140);
  if (cleanTitle.length < 2) {
    throw new AppError(400, "INVALID_TITLE", "Kaynak başlığı en az 2 karakter olmalıdır.");
  }

  const byteSize = Buffer.byteLength(params.content, "utf8");
  const maxBytes = getEnv().MAX_UPLOAD_MB * 1024 * 1024;
  if (byteSize > maxBytes) {
    throw new AppError(413, "CONTENT_TOO_LARGE", "Girilen metin boyut sınırını aşıyor.");
  }

  const pages = splitPlainTextIntoLogicalPages(params.content);
  const chunks = chunkDocumentPages(pages, 800, 120);
  const contentHash = crypto.createHash("sha256").update(params.content, "utf8").digest("hex");

  return {
    title: cleanTitle,
    sourceType: params.sourceType,
    mimeType: params.sourceType === "URL" ? "text/uri-list" : "text/plain",
    byteSize,
    pageCount: pages.length,
    contentHash,
    storagePath: null,
    chunks,
  };
}
