import crypto from "node:crypto";
import net from "node:net";
import { getEnv } from "@/server/env";
import { AppError } from "@/server/auth/guards";

const VAULT_PREFIX = "v1";

function deriveVaultKey(): Buffer {
  const secret = getEnv().AUTH_SECRET;
  return crypto.createHash("sha256").update(`lorn-byok-vault:${secret}`, "utf8").digest();
}

export function encryptUserSecret(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) {
    throw new AppError(400, "EMPTY_SECRET", "Şifrelenecek API anahtarı boş olamaz.");
  }
  const key = deriveVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${VAULT_PREFIX}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptUserSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VAULT_PREFIX) {
    return null;
  }
  try {
    const [, ivHex, tagHex, cipherHex] = parts;
    if (!ivHex || !tagHex || !cipherHex) return null;
    const key = deriveVaultKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(cipherHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskApiKeyHint(plainText: string): string {
  const clean = plainText.trim();
  if (clean.length <= 8) {
    return "••••••••";
  }
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

function isPrivateOrMetadataIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map((n) => Number(n));
    const a = parts[0] ?? 0;
    const b = parts[1] ?? 0;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / Alibaba metadata
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) {
      return true;
    }
  }
  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  "metadata.google.internal",
  "metadata",
  "instance-data",
  "kubernetes.default.svc",
]);

export function validateExternalWebUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError(400, "INVALID_URL", "Geçerli bir http:// veya https:// adresi giriniz.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(400, "UNSUPPORTED_PROTOCOL", "Yalnızca HTTP ve HTTPS bağlantıları desteklenir.");
  }
  if (parsed.username || parsed.password) {
    throw new AppError(400, "CREDENTIALS_IN_URL", "URL içinde kullanıcı adı veya şifre bulunamaz.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    BLOCKED_HOSTNAMES.has(host)
  ) {
    throw new AppError(400, "SSRF_BLOCKED_HOST", "Güvenlik nedeniyle yerel veya iç ağ adreslerine erişilemez.");
  }

  if (net.isIP(host) && isPrivateOrMetadataIp(host)) {
    throw new AppError(400, "SSRF_BLOCKED_IP", "Güvenlik nedeniyle özel ağ IP adreslerine erişilemez.");
  }

  return parsed;
}

export function validateAiBaseUrl(
  rawUrl: string,
  provider: "OLLAMA" | "OPENAI_COMPAT",
): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError(400, "INVALID_AI_URL", "Geçerli bir AI servis URL adresi giriniz.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AppError(400, "INVALID_AI_PROTOCOL", "AI servis adresi http:// veya https:// olmalıdır.");
  }
  if (parsed.username || parsed.password) {
    throw new AppError(400, "CREDENTIALS_IN_URL", "AI URL içinde kimlik bilgisi bulunamaz.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTNAMES.has(host)) {
    throw new AppError(400, "SSRF_BLOCKED_HOST", "Bu sunucu adresine güvenlik nedeniyle izin verilmiyor.");
  }

  const isLoopback =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    (provider === "OLLAMA" && host === "host.docker.internal");

  if (!isLoopback && net.isIP(host) && isPrivateOrMetadataIp(host)) {
    throw new AppError(
      400,
      "SSRF_BLOCKED_IP",
      "Özel ağ IP adreslerine bağlantı engellendi (yalnızca localhost veya genel HTTPS API kullanın).",
    );
  }

  if (!isLoopback && parsed.protocol !== "https:") {
    throw new AppError(
      400,
      "HTTPS_REQUIRED",
      "Uzaktaki AI sağlayıcıları için güvenli HTTPS bağlantısı zorunludur.",
    );
  }

  return parsed.toString().replace(/\/+$/, "");
}

