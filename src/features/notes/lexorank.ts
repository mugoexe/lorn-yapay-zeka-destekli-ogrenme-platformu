// ============================================================================
// LORN V3 — Taban-36 Tek Küçük Harfli Kesirli İndeksleme (LexoRank)
// '0'-'9' < 'a'-'z' sıralaması ASCII, UTF-16, SQLite BINARY ve PostgreSQL 16
// (C, en_US.UTF-8, tr_TR.UTF-8 / ICU) dahil tüm collation ayarlarında değişmezdir.
// ============================================================================

import { AppError } from "@/server/auth/guards";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const BASE = ALPHABET.length; // 36
const MID_INDEX = Math.floor(BASE / 2); // 18 ('i')
const VALID_KEY_REGEX = /^[0-9a-z]+$/;

function validateRawKey(label: string, raw: string | null | undefined): void {
  if (raw === null || raw === undefined || raw === "") return;
  if (!VALID_KEY_REGEX.test(raw)) {
    throw new AppError(
      400,
      "INVALID_ORDER_KEY",
      `Geçersiz ${label} sıra anahtarı formatı.`,
    );
  }
}

function normalizePrevKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  validateRawKey("alt", raw);
  const trimmed = raw.replace(/0+$/g, "");
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNextKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  validateRawKey("üst", raw);
  const trimmed = raw.replace(/0+$/g, "");
  if (trimmed.length === 0) {
    throw new AppError(
      400,
      "INVALID_ORDER_RANGE",
      "Üst sıra anahtarı minimum sınır ('0') olamaz.",
    );
  }
  return trimmed;
}

function charToDigit(ch: string | undefined, fallback: number): number {
  if (!ch) return fallback;
  const idx = ALPHABET.indexOf(ch);
  return idx === -1 ? fallback : idx;
}

/**
 * `prev < result < next` koşulunu sağlayan yeni bir sözlüksel sıra anahtarı üretir.
 * Son karakter asla '0' olmaz; böylece iki anahtar arasına sınırsız öğe eklenebilir.
 */
export function betweenOrderKeys(
  rawPrev?: string | null,
  rawNext?: string | null,
): string {
  const prev = normalizePrevKey(rawPrev);
  const next = normalizeNextKey(rawNext);

  if (prev !== null && next !== null && prev >= next) {
    throw new AppError(
      400,
      "INVALID_ORDER_RANGE",
      `Geçersiz LexoRank aralığı: "${prev}" >= "${next}"`,
    );
  }

  if (prev === null && next === null) {
    return ALPHABET[MID_INDEX]!;
  }

  let result = "";
  let i = 0;
  let nextUnbounded = next === null;

  while (true) {
    const pDigit = prev !== null && i < prev.length ? charToDigit(prev[i], 0) : 0;
    const nDigit = nextUnbounded
      ? BASE
      : i < next!.length
        ? charToDigit(next![i], BASE)
        : BASE;

    if (pDigit === nDigit) {
      result += ALPHABET[pDigit]!;
      i += 1;
      continue;
    }

    if (nDigit - pDigit > 1) {
      const mid = Math.floor((pDigit + nDigit) / 2);
      result += ALPHABET[mid]!;
      return result;
    }

    result += ALPHABET[pDigit]!;
    nextUnbounded = true;
    i += 1;
  }
}

export function generateSequentialOrderKeys(
  count: number,
  after?: string | null,
  before?: string | null,
): string[] {
  if (count <= 0) return [];
  const keys: string[] = [];
  let cursor = normalizePrevKey(after);
  const upper = normalizeNextKey(before);

  for (let i = 0; i < count; i += 1) {
    const nextKey = betweenOrderKeys(cursor, upper);
    keys.push(nextKey);
    cursor = nextKey;
  }
  return keys;
}
