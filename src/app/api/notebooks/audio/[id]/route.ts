import { podcast } from "@/features/notebook-studio/audio";
import { AppError, requireAuth } from "@/server/auth/guards";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const voice = new URL(request.url).searchParams.get("voice") ?? "classic";
    if (voice !== "piper" && voice !== "classic")
      throw new AppError(400, "INVALID_VOICE", "Ses seçimi geçersiz.");
    const buf = await podcast((await params).id, await requireAuth(), request.signal, voice);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="lorn-ders.mp3"',
      },
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof AppError ? e.message : "MP3 hazırlanamadı. Tarayıcıdan dinleyebilirsiniz.",
      },
      { status: e instanceof AppError ? e.statusCode : 503 },
    );
  }
}
