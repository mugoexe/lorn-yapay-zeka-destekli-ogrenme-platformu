import type { Answer } from "./evidence";
import { plain, roots, matches } from "./passage";
import { requestOf } from "./request";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";

// Assess the requested operations separately from the citation syntax check.
// Diagnostics describe missing obligations and never repeat user text.
export function gaps(question: string, answer: Answer, chunks: readonly Chunk[]) {
  if (!answer.usedCitationIndices.length) return [];
  const { q, parts } = requestOf(question);
  const raw = answer.answerMarkdown,
    body = plain(raw.replace(/\[\d+\]/g, ""));
  const ids = new Set(answer.usedCitationIndices);
  const used = new Set(chunks.filter((c) => ids.has(c.refIndex)).map((c) => c.sourceId));
  const items = new Set<string>();
  if (/iki (?:belge|kaynak|ders)\w*|her iki kaynak|iki ornegi.*ilke/.test(q) && used.size < 2)
    items.add("ikinci kaynak");
  if (/tablo (?:kur|yap|olustur|halinde|hazirla)|sutun.*sutun/.test(q) && !raw.includes("| ---"))
    items.add("tablo biçimi");
  if (
    /hata (?:sebeb|neden)/.test(q) &&
    /iki hata/.test(q) &&
    raw.split("\n").filter((l) => /yanlis|celis|hata|olmayan/.test(plain(l))).length < 2
  )
    items.add("iki ayrı hata nedeni");
  if (/hangi taraf|gorev\w* paylas/.test(q) && /istemci|backend/.test(q) && !/backend/.test(body))
    items.add("görev dağılımı");
  if (/agirlik\w*/.test(q) && /model/.test(q) && !/agirlik/.test(body))
    items.add("model ağırlıkları");
  if (/(?:ilk adim|tablo|sutun|hata kod|ilk islem)/.test(q)) {
    const codes = q.match(/\b[1-5](?:\d\d|xx)\b/g) ?? [];
    if (
      codes.some((c) => !body.split(" ").includes(c)) ||
      /Belirtilmemiş|karar bulunamadı/.test(raw)
    )
      items.add("kodların neden ve adımları");
  }
  if (parts.length > 1 && !/doğrulanam|yeterli kanıt/i.test(raw)) {
    for (const part of parts) {
      const terms = roots(part).filter(
        (k) => !/^(peki|ayni|yapi|veri|dogr|bunu|yaza|yapt|olur|kull)/.test(k),
      );
      if (terms.length >= 3 && !matches(body, terms)) items.add("alt sorunun dayanağı");
    }
  }
  return [...items];
}
