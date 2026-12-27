import { renderPreview } from "@/server/documents/preview";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { assertNotebookReadAccess, getOptionalActor } from "@/server/auth/guards";

export async function GET(req: Request, { params }: { params: Promise<{ chunk: string }> }) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": "application/pdf",
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
  });
  const missing = () => new Response(null, { status: 404, headers });
  try {
    const { chunk } = await params;
    const row = await db.sourceChunk.findUnique({
      where: { id: chunk },
      include: { source: true },
    });
    if (!row || row.source.notebookId !== row.notebookId) return missing();
    await assertNotebookReadAccess(row.notebookId, await getOptionalActor());
    const s = row.source;
    const query = new URL(req.url).searchParams;
    if (
      !s.isSelected ||
      s.sourceType !== "PDF" ||
      s.contentHash !== query.get("v") ||
      String(row.pageNumber) !== query.get("p") ||
      !s.storagePath ||
      path.basename(s.storagePath) !== s.storagePath
    )
      return missing();
    const bytes = await readFile(
      path.join(
        process.env.LORN_STORAGE_ROOT ?? path.join(process.cwd(), "storage"),
        "uploads",
        s.storagePath,
      ),
    );
    if (
      createHash("sha256").update(bytes).digest("hex") !== s.contentHash ||
      bytes.subarray(0, 5).toString() !== "%PDF-"
    )
      return missing();
    if (query.get("preview") === "1") {
      const preview = await renderPreview(bytes, row.pageNumber);
      return Response.json(preview, { headers: { "Cache-Control": "private, no-store" } });
    }
    const range = req.headers.get("range");
    if (!range) return new Response(new Uint8Array(bytes), { headers });
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match?.[2]));
    const end =
      match?.[1] && match[2] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
    if (!match || !Number.isSafeInteger(start) || start > end) {
      headers.set("Content-Range", "bytes */" + bytes.length);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + bytes.length);
    return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { headers, status: 206 });
  } catch {
    return missing();
  }
}
