import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { AppError } from "@/server/auth/guards";
const run = promisify(execFile);
let running = 0;
export async function readScans(file: string, pages: number[]) {
  if (pages.length > 20)
    throw new AppError(
      422,
      "OCR_LIMIT",
      "Tek dosyada en fazla 20 tarama sayfası işlenebilir. PDF’yi bölerek yükleyin.",
    );
  if (running >= 2) throw new AppError(429, "OCR_BUSY", "OCR meşgul. Biraz sonra yeniden deneyin.");
  let dir: string | undefined;
  running++;
  const result = new Map<number, string>();
  const stop = Date.now() + 110000;
  try {
    dir = await mkdtemp(path.join(tmpdir(), "lorn-scan-"));
    const opts = () => ({
      timeout: Math.max(1, Math.min(15000, stop - Date.now())),
      maxBuffer: 1024 * 1024,
      encoding: "utf8" as const,
      env: {
        NODE_ENV: process.env.NODE_ENV,
        PATH: process.env.PATH,
        OMP_THREAD_LIMIT: "1",
        LANG: "C.UTF-8",
      },
    });
    for (const page of pages) {
      if (Date.now() >= stop) throw Error("timeout");
      const base = path.join(dir, String(page));
      await run(
        "pdftoppm",
        [
          "-f",
          String(page),
          "-l",
          String(page),
          "-scale-to",
          "2300",
          "-gray",
          "-singlefile",
          "-png",
          file,
          base,
        ],
        opts(),
      );
      const { stdout } = await run(
        "tesseract",
        [base + ".png", "stdout", "-l", "tur+eng", "--psm", "6"],
        opts(),
      );
      if (stdout.trim()) result.set(page, stdout.trim());
    }
    return result;
  } catch {
    throw new AppError(
      422,
      "OCR_FAILED",
      "Tarama okunamadı. Poppler, Tesseract ve Türkçe/İngilizce dil paketlerini kontrol edin veya daha küçük bir PDF yükleyin.",
    );
  } finally {
    running--;
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}
