import { practice } from "@/features/notebook-studio/practice";
import { AppError, requireAuth } from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
export async function POST(req: Request) {
  try {
    const actor = await requireAuth();
    if (!checkRateLimit("practice:" + actor.id, 60, 60000).allowed)
      return Response.json({ error: "Bir dakika sonra tekrar dene." }, { status: 429 });
    return Response.json(await practice(await req.json(), actor), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof AppError ? e.message : "Oturum açılamadı. Alıntıyı yeniden seç." },
      { status: e instanceof AppError ? e.statusCode : 400 },
    );
  }
}
