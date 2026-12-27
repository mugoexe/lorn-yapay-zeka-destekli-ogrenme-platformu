import { compatible } from "@/server/ai/request";
import { plain } from "@/server/ai/passage";
import { sanitizeUntrustedChunkText } from "@/server/ai/prompts/notebook";
import { AppError } from "@/server/auth/guards";
import type { Prisma } from "@prisma/client";

// A partial excerpt must not turn a disputed value into a memorization card.
export async function verifyCard(
  tx: Prisma.TransactionClient,
  notebookId: string,
  term: string,
  definition: string,
  content: string,
) {
  const fail = () =>
    new AppError(
      422,
      "DISPUTED",
      "Bu bilgi eksik veya çelişkili. Kaynakları kontrol etmeden kart eklenemez.",
    );
  const clean = (s: string) =>
    sanitizeUntrustedChunkText(s).normalize("NFKC").replace(/\s+/g, " ").trim();
  if (
    !compatible(term, definition) ||
    !clean(content).includes(clean(definition)) ||
    /celiski|belirsiz|dogrulanamadi|belirtilme|bilinmiyor|yetersiz kanit/.test(plain(definition))
  )
    throw fail();
  const facts = (s: string) =>
    clean(s)
      .split(/(?<=[.!?])\s+/)
      .flatMap((line) => {
        const m = plain(line).match(
          /(?:^| )((?:[a-z]+ ){1,5}(?:tarihi|kapasitesi|fiyati|ucreti|suresi|sayisi|agirligi|sicakligi)) (\d+(?: [a-z]+)?)/,
        );
        return m ? [{ attribute: m[1]!, value: m[2]! }] : [];
      });
  const values = facts(definition);
  const code = term.match(/^\d{3}\b/)?.[0];
  if (!values.length && !code) return;
  const sources = await tx.sourceChunk.findMany({
    where: { notebookId, source: { isSelected: true } },
    select: { content: true },
  });
  for (const s of sources) {
    for (const entry of facts(s.content))
      if (
        values.some(
          (v) =>
            (v.attribute.endsWith(entry.attribute) || entry.attribute.endsWith(v.attribute)) &&
            v.value !== entry.value,
        )
      )
        throw fail();
    if (code)
      for (const line of s.content.split("\n")) {
        const [name, meaning] = line.split("→");
        if (meaning && name?.trim().startsWith(code + " ") && plain(meaning) !== plain(definition))
          throw fail();
      }
  }
}
