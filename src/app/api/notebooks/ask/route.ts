import { askNotebookQuestionForUser } from "@/features/notebook-studio/service";
import { requireAuth, AppError } from "@/server/auth/guards";

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  ) {
    return Response.json({ error: "Geçersiz istek." }, { status: 403 });
  }
  try {
    const actor = await requireAuth();
    const input = await req.json();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, req.signal]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(out) {
        const send = (value: object) => {
          if (!signal.aborted) out.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
        };
        void askNotebookQuestionForUser(input, actor, {
          signal,
          preview: (title, page, excerpt) => send({ preview: { title, page, excerpt } }),
        })
          .then((data) => send({ ok: true, data }))
          .catch((err) =>
            send({
              ok: false,
              error: err instanceof AppError ? err.message : "Soru yanıtlanamadı.",
            }),
          )
          .finally(() => {
            if (!controller.signal.aborted) out.close();
          });
      },
      cancel() {
        controller.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Accel-Buffering": "no",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof AppError ? e.message : "İstek okunamadı." },
      { status: e instanceof AppError ? e.statusCode : 400 },
    );
  }
}
