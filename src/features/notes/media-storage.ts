import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/server/auth/guards";

const MAX_NOTE_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const SAFE_MEDIA_FILENAME = /^[a-f0-9-]{20,64}\.(png|jpg|webp|gif)$/;
const SAFE_OWNER_ID = /^[a-z0-9_-]{8,64}$/i;

export interface DetectedImageFormat {
  ext: "png" | "jpg" | "webp" | "gif";
  mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
}

/**
 * Yalnızca güvenli raster görsellerin (PNG, JPEG, WEBP, GIF) magic-byte imzasını doğrular.
 * SVG dosyaları XSS riski nedeniyle kesin olarak reddedilir.
 */
export function detectSafeRasterImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.byteLength < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  // GIF: GIF87a veya GIF89a
  const gifHeader = buffer.subarray(0, 6).toString("ascii");
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return { ext: "gif", mimeType: "image/gif" };
  }

  // WEBP: RIFF....WEBP
  const riff = buffer.subarray(0, 4).toString("ascii");
  const webp = buffer.subarray(8, 12).toString("ascii");
  if (riff === "RIFF" && webp === "WEBP") {
    return { ext: "webp", mimeType: "image/webp" };
  }

  return null;
}

export function getNoteMediaBaseDir(): string {
  return path.resolve(
    process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
    "note-media",
  );
}

function resolveUserMediaDir(ownerId: string): string {
  if (!SAFE_OWNER_ID.test(ownerId)) {
    throw new AppError(400, "INVALID_OWNER", "Geçersiz kullanıcı dizini.");
  }
  const base = getNoteMediaBaseDir();
  const userDir = path.resolve(base, ownerId);
  if (!userDir.startsWith(base + path.sep)) {
    throw new AppError(403, "PATH_TRAVERSAL", "Geçersiz depolama yolu.");
  }
  return userDir;
}

export async function saveUserNoteImageBuffer(
  ownerId: string,
  buffer: Buffer,
): Promise<{ mediaFile: string; mimeType: string; byteSize: number }> {
  if (buffer.byteLength === 0) {
    throw new AppError(400, "EMPTY_IMAGE", "Boş görsel yüklenemez.");
  }
  if (buffer.byteLength > MAX_NOTE_IMAGE_BYTES) {
    throw new AppError(
      413,
      "IMAGE_TOO_LARGE",
      "Görsel boyutu en fazla 8 MB olabilir.",
    );
  }

  const format = detectSafeRasterImageFormat(buffer);
  if (!format) {
    throw new AppError(
      400,
      "UNSUPPORTED_IMAGE",
      "Yalnızca PNG, JPEG, WEBP veya GIF görselleri desteklenir (SVG güvenlik nedeniyle kapalıdır).",
    );
  }

  const userDir = resolveUserMediaDir(ownerId);
  await fs.mkdir(userDir, { recursive: true });

  const mediaFile = `${crypto.randomUUID()}.${format.ext}`;
  const fullPath = path.resolve(userDir, mediaFile);
  if (!fullPath.startsWith(userDir + path.sep)) {
    throw new AppError(403, "PATH_TRAVERSAL", "Geçersiz dosya yolu.");
  }

  await fs.writeFile(fullPath, buffer, { mode: 0o600 });
  return {
    mediaFile,
    mimeType: format.mimeType,
    byteSize: buffer.byteLength,
  };
}

export async function readUserNoteImageBuffer(
  ownerId: string,
  mediaFile: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!SAFE_MEDIA_FILENAME.test(mediaFile)) {
    throw new AppError(400, "INVALID_MEDIA_FILE", "Geçersiz medya dosya adı.");
  }

  const userDir = resolveUserMediaDir(ownerId);
  const fullPath = path.resolve(userDir, mediaFile);
  if (!fullPath.startsWith(userDir + path.sep)) {
    throw new AppError(403, "PATH_TRAVERSAL", "Geçersiz medya erişimi.");
  }

  let buffer: Buffer;
  try {
    buffer = await fs.readFile(fullPath);
  } catch {
    throw new AppError(404, "MEDIA_NOT_FOUND", "Görsel bulunamadı.");
  }

  const format = detectSafeRasterImageFormat(buffer);
  if (!format) {
    throw new AppError(422, "CORRUPT_MEDIA", "Görsel biçimi doğrulanamadı.");
  }

  return { buffer, mimeType: format.mimeType };
}

export async function deleteUserNoteImageIfExists(
  ownerId: string,
  mediaFile: string,
): Promise<void> {
  if (!SAFE_MEDIA_FILENAME.test(mediaFile)) return;
  try {
    const userDir = resolveUserMediaDir(ownerId);
    const fullPath = path.resolve(userDir, mediaFile);
    if (fullPath.startsWith(userDir + path.sep)) {
      await fs.unlink(fullPath);
    }
  } catch {
    // Zaten silinmişse yoksay
  }
}
