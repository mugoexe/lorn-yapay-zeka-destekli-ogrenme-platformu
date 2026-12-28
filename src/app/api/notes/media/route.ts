import { NextResponse } from "next/server";
import { AppError, requireAuth } from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { assertNotePageOwnership } from "@/features/notes/service";
import { saveUserNoteImageBuffer } from "@/features/notes/media-storage";
import { deleteNotePageSchema } from "@/features/notes/schemas";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    // Multipart CSRF / Origin doğrulaması
    const origin = req.headers.get("origin");
    const host = req.headers.get("host");
    if (
      !origin ||
      !host ||
      !URL.canParse(origin) ||
      new URL(origin).host !== host ||
      req.headers.get("sec-fetch-site") === "cross-site"
    ) {
      return NextResponse.json(
        { ok: false, error: "Geçersiz istek kaynağı." },
        { status: 403 },
      );
    }

    // Bellek tamponlaması öncesi Content-Length kontrolü
    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > MAX_UPLOAD_BYTES + 65_536) {
      return NextResponse.json(
        { ok: false, error: "Görsel boyutu en fazla 8 MB olabilir." },
        { status: 413 },
      );
    }

    const actor = await requireAuth();
    const rate = checkRateLimit(`note-media:${actor.id}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Çok sık görsel yükleme isteği gönderildi." },
        { status: 429 },
      );
    }

    const formData = await req.formData();
    const rawPageId = formData.get("pageId");
    const pageCheck = deleteNotePageSchema.safeParse({ pageId: rawPageId });
    if (!pageCheck.success) {
      return NextResponse.json(
        { ok: false, error: "Geçersiz not sayfası kimliği." },
        { status: 400 },
      );
    }

    const page = await assertNotePageOwnership(pageCheck.data.pageId, actor);
    if (page.ownerId !== actor.id) {
      return NextResponse.json(
        { ok: false, error: "Görsel yalnızca sayfa sahibi tarafından yüklenebilir." },
        { status: 403 },
      );
    }

    const file = formData.get("file");
    if (!(file instanceof Blob)) {
      return NextResponse.json(
        { ok: false, error: "Yüklenecek görsel dosyası bulunamadı." },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Görsel boyutu en fazla 8 MB olabilir." },
        { status: 413 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const saved = await saveUserNoteImageBuffer(
      actor.id,
      Buffer.from(arrayBuffer),
    );

    return NextResponse.json({
      ok: true,
      data: {
        mediaFile: saved.mediaFile,
        url: `/api/notes/media/${saved.mediaFile}`,
        byteSize: saved.byteSize,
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
      { ok: false, error: "Görsel kaydedilirken hata oluştu." },
      { status: 500 },
    );
  }
}
