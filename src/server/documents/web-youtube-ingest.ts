import crypto from "node:crypto";
import DOMPurify from "isomorphic-dompurify";
import { AppError } from "@/server/auth/guards";
import { validateExternalWebUrl } from "@/server/security/secret-vault";
import { chunkDocumentPages, type ExtractedPage } from "@/server/documents/chunker";
import type { IngestedDocumentResult } from "@/server/documents/ingest";

const MAX_REMOTE_HTML_BYTES = 2 * 1024 * 1024; // 2 MB

export function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host === "youtube.com" || host === "m.youtube.com") {
    if (url.pathname === "/watch") {
      candidate = url.searchParams.get("v");
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if ((parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") && parts[1]) {
        candidate = parts[1];
      }
    }
  }

  if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
    return candidate;
  }
  return null;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function formatSecondsTimestamp(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `[${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}]`;
}

export function parseYouTubeCaptionXml(xml: string): string {
  const entries: string[] = [];
  const regex = /<text\b[^>]*start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/gi;
  let match = regex.exec(xml);
  while (match) {
    const startSec = Number(match[1] ?? "0");
    const rawBody = decodeXmlEntities(match[2] ?? "");
    const clean = DOMPurify.sanitize(rawBody, { ALLOWED_TAGS: [] }).replace(/\s+/g, " ").trim();
    if (clean) {
      entries.push(`${formatSecondsTimestamp(startSec)} ${clean}`);
    }
    match = regex.exec(xml);
  }
  return entries.join("\n");
}

export function extractReadableTextFromHtml(html: string): { title: string; bodyText: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch?.[1]
    ? DOMPurify.sanitize(decodeXmlEntities(titleMatch[1]), { ALLOWED_TAGS: [] }).trim()
    : "";

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<(nav|footer|header|aside)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|section|article|br|tr)>/gi, "\n");

  const cleanText = DOMPurify.sanitize(decodeXmlEntities(stripped), { ALLOWED_TAGS: [] })
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 2)
    .join("\n");

  return {
    title: rawTitle,
    bodyText: cleanText,
  };
}

async function fetchBoundedText(targetUrl: URL): Promise<string> {
  const res = await fetch(targetUrl.toString(), {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(12_000),
    headers: {
      "User-Agent": "LORN-Academic-Reader/2.0 (+https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu)",
      Accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.9",
    },
  });

  if (res.url) {
    // Yönlendirme sonrası hedef URL'i de SSRF kurallarıyla yeniden doğrula
    validateExternalWebUrl(res.url);
  }

  if (!res.ok) {
    throw new AppError(502, "REMOTE_FETCH_ERROR", `Kaynak adresinden içerik alınamadı (HTTP ${res.status}).`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_REMOTE_HTML_BYTES) {
    return buf.subarray(0, MAX_REMOTE_HTML_BYTES).toString("utf8");
  }
  return buf.toString("utf8");
}

async function fetchYouTubeTranscriptAndMeta(
  videoId: string,
): Promise<{ title: string; transcript: string }> {
  const watchUrl = new URL(`https://www.youtube.com/watch?v=${videoId}`);
  const html = await fetchBoundedText(watchUrl);
  const { title: rawPageTitle } = extractReadableTextFromHtml(html);
  const cleanTitle = rawPageTitle.replace(/\s*-\s*YouTube$/i, "").trim() || `YouTube Ders Videosu (${videoId})`;

  // captionTracks dizisinden ilk altyazı (tercihen tr veya en) URL'sini bul
  const captionMatch = html.match(/"captionTracks":\s*(\[[\s\S]*?\])\s*,\s*"audioTracks"/);
  if (captionMatch?.[1]) {
    try {
      const tracks = JSON.parse(captionMatch[1]) as Array<{
        baseUrl?: string;
        languageCode?: string;
      }>;
      const preferred =
        tracks.find((t) => t.languageCode?.startsWith("tr")) ??
        tracks.find((t) => t.languageCode?.startsWith("en")) ??
        tracks[0];
      if (preferred?.baseUrl) {
        const capUrl = validateExternalWebUrl(preferred.baseUrl);
        const xml = await fetchBoundedText(capUrl);
        const parsedCaption = parseYouTubeCaptionXml(xml);
        if (parsedCaption.length >= 40) {
          return { title: cleanTitle, transcript: parsedCaption };
        }
      }
    } catch {
      // Altyazı ayrıştırma başarısız olursa açıklama yedeklemesine geç
    }
  }

  const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
  const shortDesc = descMatch?.[1]
    ? JSON.parse(`"${descMatch[1]}"`) as string
    : "";

  return {
    title: cleanTitle,
    transcript: shortDesc.trim(),
  };
}

function splitIntoPages(text: string, charsPerPage: number = 2000): ExtractedPage[] {
  const pages: ExtractedPage[] = [];
  let offset = 0;
  let pageNumber = 1;
  while (offset < text.length) {
    const slice = text.slice(offset, offset + charsPerPage).trim();
    if (slice) {
      pages.push({ pageNumber, text: slice });
      pageNumber += 1;
    }
    offset += charsPerPage;
  }
  return pages;
}

export async function ingestExternalUrlOrYouTubeSource(params: {
  url: string;
  customTitle?: string;
  manualTranscript?: string;
}): Promise<IngestedDocumentResult & { sourceUrl: string }> {
  const validatedUrl = validateExternalWebUrl(params.url);
  const videoId = extractYouTubeVideoId(validatedUrl);
  const isYouTube = Boolean(videoId);
  const manualClean = DOMPurify.sanitize(params.manualTranscript ?? "", {
    ALLOWED_TAGS: [],
  }).trim();

  let resolvedTitle = (params.customTitle ?? "").trim();
  let extractedText = "";

  try {
    if (videoId) {
      const yt = await fetchYouTubeTranscriptAndMeta(videoId);
      if (!resolvedTitle) resolvedTitle = yt.title;
      extractedText = yt.transcript;
    } else {
      const html = await fetchBoundedText(validatedUrl);
      const parsed = extractReadableTextFromHtml(html);
      if (!resolvedTitle) resolvedTitle = parsed.title;
      extractedText = parsed.bodyText;
    }
  } catch (err) {
    if (!manualClean) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        502,
        "URL_UNREACHABLE",
        "Bağlantıya erişilemedi. Çevrimdışı ortamdaysanız veya video altyazısı kapalıysa transkript/metin kutusuna içeriği yapıştırarak ekleyebilirsiniz.",
      );
    }
  }

  const combinedText = [extractedText, manualClean].filter(Boolean).join("\n\n").trim();
  if (combinedText.length < 25) {
    throw new AppError(
      422,
      "EMPTY_REMOTE_CONTENT",
      isYouTube
        ? "Bu YouTube videosunda açık altyazı bulunamadı. Lütfen video transkriptini veya ders özetini aşağıdaki metin alanına yapıştırın."
        : "Belirtilen web sayfasından yeterli okunabilir ders metni çıkarılamadı.",
    );
  }

  const finalTitle = (
    resolvedTitle ||
    (videoId ? `YouTube Ders (${videoId})` : validatedUrl.hostname)
  ).slice(0, 140);

  const pages = splitIntoPages(combinedText);
  const chunks = chunkDocumentPages(pages, 800, 120);
  const contentHash = crypto.createHash("sha256").update(combinedText, "utf8").digest("hex");

  return {
    title: finalTitle,
    sourceType: isYouTube ? "YOUTUBE" : "URL",
    sourceUrl: validatedUrl.toString(),
    mimeType: isYouTube ? "text/x-youtube-transcript" : "text/html",
    byteSize: Buffer.byteLength(combinedText, "utf8"),
    pageCount: pages.length,
    contentHash,
    storagePath: null,
    chunks,
  };
}

