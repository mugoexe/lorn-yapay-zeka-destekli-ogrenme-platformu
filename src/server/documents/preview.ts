import { execFile } from "node:child_process";
export type PdfWord = { x: number; y: number; w: number; h: number; text: string };
function run(tool: string, args: string[], pdf: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    const child = execFile(
      tool,
      args,
      {
        encoding: "buffer",
        timeout: 9000,
        maxBuffer: 4_000_000,
        env: { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, LANG: "C.UTF-8" },
      },
      (error, out) => (error ? reject(error) : resolve(out)),
    );
    child.stdin?.on("error", reject);
    child.stdin?.end(pdf);
  });
}
let active = 0;
// Both Poppler passes consume exactly the bytes that passed the source and hash checks.
export async function renderPreview(bytes: Buffer, page: number) {
  if (active >= 2 || !Number.isSafeInteger(page) || page < 1) throw Error("preview");
  active++;
  try {
    const args = ["-f", String(page), "-l", String(page)];
    const image = await run(
      "pdftoppm",
      [...args, "-scale-to", "1440", "-singlefile", "-jpeg", "-"],
      bytes,
    );
    if (image[0] !== 255 || image[1] !== 216) throw Error("preview");
    const xml = (await run("pdftotext", [...args, "-bbox-layout", "-", "-"], bytes)).toString();
    const size = xml.match(/<page width="([\d.]+)" height="([\d.]+)"/);
    const width = Number(size?.[1]),
      height = Number(size?.[2]);
    const words: PdfWord[] = [];
    for (const m of xml.matchAll(
      /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g,
    )) {
      const x = Number(m[1]) / width,
        y = Number(m[2]) / height,
        w = Number(m[3]) / width - x,
        h = Number(m[4]) / height - y;
      if (x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.001 && y + h <= 1.001)
        words.push({ x, y, w, h, text: m[5]!.replace(/&(?:quot|amp|lt|gt|apos);/g, " ") });
      if (words.length > 9000) {
        words.length = 0;
        break;
      }
    }
    return { image: "data:image/jpeg;base64," + image.toString("base64"), words };
  } finally {
    active--;
  }
}
