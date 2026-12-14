import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import {
  AppError,
  assertNotebookReadAccess,
  assertSetReadAccess,
  requireAuth,
} from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { retrieveSelectedNotebookChunks } from "@/server/documents/retriever";
import { generateSocraticHint } from "@/server/ai/provider";
import { socraticAskSchema } from "@/features/notebook-studio/schemas";

export async function POST(request: NextRequest) {
  try {
    const actor = await requireAuth();
    const rate = checkRateLimit(`socratic:${actor.id}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Çok sık soru gönderildi, lütfen kısa süre bekleyin." },
        { status: 429 },
      );
    }

    const body: unknown = await request.json();
    const parsed = socraticAskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Geçersiz soru." },
        { status: 400 },
      );
    }

    const { question, pathname } = parsed.data;
    let contextSnippet = "";

    const notebookMatch = pathname.match(/^\/notebooks\/([^/]+)/);
    const setMatch = pathname.match(/^\/sets\/([^/]+)/);

    if (notebookMatch?.[1] && notebookMatch[1] !== "new") {
      const notebookId = notebookMatch[1];
      await assertNotebookReadAccess(notebookId, actor);
      try {
        const chunks = await retrieveSelectedNotebookChunks({
          notebookId,
          query: question,
          topK: 2,
        });
        contextSnippet = chunks.map((c) => `${c.sourceTitle} (s.${c.pageNumber}): ${c.content}`).join("\n");
      } catch {
        contextSnippet = "";
      }
    } else if (setMatch?.[1] && setMatch[1] !== "new") {
      const setId = setMatch[1];
      await assertSetReadAccess(setId, actor);
      const cards = await db.flashcard.findMany({
        where: { setId },
        take: 12,
        select: { term: true, definition: true },
      });
      contextSnippet = cards.map((c) => `${c.term}: ${c.definition}`).join("\n");
    }

    const hint = await generateSocraticHint({
      userId: actor.id,
      question,
      contextSnippet,
    });

    return NextResponse.json({ ok: true, answer: hint }, { status: 200 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json(
      { ok: false, error: "Sokratik asistan şu anda yanıt veremiyor." },
      { status: 500 },
    );
  }
}

