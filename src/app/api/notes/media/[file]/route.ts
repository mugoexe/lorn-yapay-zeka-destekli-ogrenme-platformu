import { NextResponse } from "next/server";
import { AppError, requireAuth } from "@/server/auth/guards";
import { readUserNoteImageBuffer } from "@/features/notes/media-storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ file: string }> },
) {
  try {
    const actor = await requireAuth();
    const { file } = await context.params;
    const { buffer, mimeType } = await readUserNoteImageBuffer(actor.id, file);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, max-age=3600, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Görsel okunamadı." },
      { status: 500 },
    );
  }
}
