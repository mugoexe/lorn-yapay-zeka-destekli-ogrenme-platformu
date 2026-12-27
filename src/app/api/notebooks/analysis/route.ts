import { analyzeNotebook } from "@/features/notebook-studio/analysis";
import { requireAuth, AppError } from "@/server/auth/guards";
export async function POST(req: Request) {
  try {
    const actor = await requireAuth();
    return Response.json(await analyzeNotebook(await req.json(), actor), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof AppError
            ? e.message
            : "Analiz tamamlanamadı. Kaynak ve sayfayı kontrol edin.",
      },
      { status: e instanceof AppError ? e.statusCode : 400 },
    );
  }
}
