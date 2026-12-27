import { reviseOrder, clarifyOrder } from "@/server/ai/follow-calculation";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { AppError, assertNotebookReadAccess } from "@/server/auth/guards";
import type { AuthenticatedActor } from "@/server/auth";
import { fold, words } from "@/server/documents/turkish";
export async function selectionKey(notebookId: string) {
  const sources = await db.notebookSource.findMany({
    where: { notebookId, isSelected: true },
    orderBy: { id: "asc" },
    select: { id: true, contentHash: true },
  });
  return createHash("sha256").update(JSON.stringify(sources)).digest("hex");
}
async function recent(notebookId: string, actorId: string, contextKey: string) {
  const rows = await db.notebookMessage.findMany({
    where: { notebookId, actorId, role: "USER", contextKey, topic: { not: null } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, topic: true, content: true },
    take: 100,
  });
  const known = new Set<string>();
  return rows
    .flatMap((row) => {
      const topic = row.topic?.trim();
      if (!topic || known.has(topic.toLocaleLowerCase("tr"))) return [];
      known.add(topic.toLocaleLowerCase("tr"));
      return [{ id: row.id, topic, question: row.content.slice(0, 160) }];
    })
    .slice(0, 12);
}
export async function notebookTopics(
  notebookId: string,
  actor: AuthenticatedActor,
  forget = false,
) {
  await assertNotebookReadAccess(notebookId, actor);
  if (forget) {
    await db.notebookMessage.updateMany({
      where: { notebookId, actorId: actor.id, role: "USER" },
      data: { topic: null, contextKey: null },
    });
    return [];
  }
  return recent(notebookId, actor.id, await selectionKey(notebookId));
}
export async function conversationContext(
  notebookId: string,
  actorId: string,
  question: string,
  reset: boolean,
  topicId?: string,
) {
  const contextKey = await selectionKey(notebookId);
  const history = reset ? [] : await recent(notebookId, actorId, contextKey);
  const explicit = history.find((t) => t.id === topicId);
  if (topicId && !reset && !explicit)
    throw new AppError(
      409,
      "STALE_CONTEXT",
      "Bu konu artık seçili kaynaklarla eşleşmiyor. Konuları yenileyin.",
    );
  const lower = question.toLocaleLowerCase("tr");
  const follow =
    /(?:sayisi|adedi|kisi|adet) .*?(?:art|azal|ekle|cikar|eksil)/.test(fold(lower)) ||
    /^(?:peki|ya |bunun|bunu|buna|bunlar|bu (?:konu|durum|süreç|olay|kavram)|o |onun|onu |orada|ayrıca|neden\?|nasıl\?|örnek ver|devam et|daha (?:basit|ayrıntılı)|ilk konu|önceki konu|bir önceki konu)/u.test(
      lower,
    );
  const keys = new Set(
    words(lower)
      .map(fold)
      .filter((w) => w.length >= 4),
  );
  const ranked = history
    .map((t) => ({ t, score: words(t.topic).filter((w) => keys.has(fold(w))).length }))
    .sort((a, b) => b.score - a.score);
  const chosen =
    explicit ??
    (!follow
      ? undefined
      : /^(bir )?önceki konu/u.test(lower)
        ? history[1]
        : /^ilk konu/u.test(lower)
          ? history.at(-1)
          : ranked[0]?.t);
  const subject = chosen?.topic ?? null;
  const revised =
    subject && subject.endsWith(" · TL") ? reviseOrder(subject.slice(0, -5), question) : undefined;
  if (revised !== undefined)
    return {
      topic: revised?.replace(/ birlikte toplam kac TL tutar\?$/, "") ?? subject,
      contextKey,
      resolved: revised ?? clarifyOrder,
      subject,
    };
  const topic =
    subject ??
    question
      .replace(
        /\s+(?:nedir|nerede|ne zaman|hangi|kaç|nasıl|neden|ne işe|kim|ne kadar)(?=[ ?!.]|$).*$/iu,
        "",
      )
      .replace(/[?.!]+$/, "")
      .trim()
      .slice(0, 120);
  const resolved = subject
    ? subject +
      " — " +
      question.replace(
        /^(peki|ya|bunu|bunun|buna|onun|onu|orada|(?:bir )?önceki konu\p{L}*|ilk konu\p{L}*)[, ]+/iu,
        "",
      )
    : question;
  return { topic, contextKey, resolved, subject };
}
