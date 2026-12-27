import { sanitizeUntrustedChunkText, type PromptChunkContext as Chunk } from "./prompts/notebook";
import { courseConcepts, spread } from "./course";

export type Note = {
  c: Chunk;
  title: string;
  definition: string;
  why: string;
  example: string;
  question?: string;
  score?: number;
};
const lower = (s: string) => s.toLocaleLowerCase("tr");
const common = new Set(
  "yine dolayı değil olarak için veya gibi daha kadar ancak göre sonra önce olan arasında burada nasıl neden zaman aynı yüksek diğer elde edilir ifade olabilir şekilde amacı deneyin kullanılır gerekir tarafından farklı verilen hangi bütün edilirken böyle değer aşağıdaki yapılan bunun ise üzere deney".split(
    " ",
  ),
);
export function terms(s: string) {
  return [...new Set((lower(s).match(/\p{L}{4,}/gu) ?? []).filter((w) => !common.has(w)))];
}

// Keep a sentence inside its original chunk so citations never drift to the next page.
function prose(c: Chunk) {
  const lines = sanitizeUntrustedChunkText(c.content)
    .normalize("NFKC")
    .split(/\n+/)
    .map((s) => s.replace(/^[\p{Co}•◦▪–\s]+/gu, "").trim());
  const candidates: { text: string; score: number; title: string; question?: string }[] = [];
  let buffer = "",
    heading = "",
    question = "",
    purpose = false;
  for (const line of lines) {
    if (
      !line ||
      !/\p{L}/u.test(line) ||
      /[=∑∫{}<>]|\p{Co}|\.{3}|^YZP\d+|https?:|^hafta\s*\d+$/iu.test(line)
    ) {
      buffer = "";
      continue;
    }
    if (/^deney\s*[-–]?\s*\d+/iu.test(line)) {
      heading = line.replace(/^deney\s*[-–]?\s*\d+\s*[:.-]?\s*/iu, "");
      buffer = "";
      continue;
    }
    if (/^(?:deneyin )?amaç(?:ı)?\s*:?$/iu.test(line)) {
      purpose = true;
      buffer = "";
      continue;
    }
    if (line.endsWith("?")) {
      if (!candidates.length && !question && line.length < 92) question = line;
      buffer = "";
      continue;
    }
    if (line.endsWith(":")) {
      buffer = "";
      purpose = false;
      continue;
    }
    if (!buffer && !/^[A-ZÇĞİÖŞÜ]/u.test(line)) continue;
    if (buffer && !purpose && /^[A-ZÇĞİÖŞÜ]/u.test(line) && !/[,.]$/.test(buffer)) buffer = "";
    buffer = (buffer + " " + line).trim();
    const sentences = buffer.split(/(?<=\.)\s+(?=[A-ZÇĞİÖŞÜ])/u);
    buffer = buffer.endsWith(".") ? "" : sentences.pop()!;
    for (const text of sentences) {
      const goal = purpose;
      purpose = false;
      if (
        /(?:\([abc]\)|\d+ dk|Şekil\s*\d|ödev|Bu sorular|Ders programı|[ıiuü]n[ıiuü]z\.|yın\.|yiniz\.|iniz\.|tekrarlayın|gözlemleyin|açıklayacağız|öğreneceğiz|Ders saat|^Dolayısıyla|^Bu paydanın)/iu.test(
          text,
        )
      )
        continue;
      if (
        text.length < 32 ||
        text.length > 240 ||
        !text.endsWith(".") ||
        !/^[A-ZÇĞİÖŞÜ]/u.test(text) ||
        /[\[\]@|→?]|(?:\d+\s+){2}|\b(?:Şekil|Tablo)\s*\d|^(?:Bu durumda|Buna göre|Örne[kğ]|Burada|Bunun|Böylece|Bunlar|Daha sonra|Aşağıda|Yukarıda)|\s[a-z]\.$/u.test(
          text,
        ) ||
        terms(text).length < 3
      )
        continue;
      const label = text.match(/^([^:]{3,48}): /)?.[1];
      const meaningfulLabel =
        label && !/^(?:özellik|ozellik|amaç|sonuç|tanım)$/iu.test(label) ? label : undefined;
      const cleanText = label && !meaningfulLabel ? text.slice(label.length + 1).trim() : text;
      const lead = cleanText.split(/[,;:(]/)[0]!.trim();
      const phrase =
        lead.length >= 3 &&
        lead.length <= 39 &&
        !/^(?:yine|ancak|ilk olarak|bu nedenle|ayrıca)$/iu.test(lead)
          ? lead
          : undefined;
      const keywords = terms(cleanText).filter(
        (w) =>
          !/^(?:yine|oluştuğunda|olan|birlikte|edilen|zaman|olduğunda|aynı|arasında|bazı|durumlarda|hangi|herhangi|yapılan|yapmak|sadece|seçilen|genellikle|birçok|ölçmelerin|artık|sonucunda|kabul|nasıl|göre|gibi|daha|diğer|bütün|tamamıyla)$/u.test(
            w,
          ),
      );
      const title = (
        goal && heading
          ? lower(heading)
          : meaningfulLabel || phrase || keywords.slice(0, 2).join(" · ") || terms(cleanText)[0]!
      ).slice(0, 72);
      const score =
        Number(goal) * 10 +
        Number(!!label) * 4 +
        Number(/(?:denir|tanımlanır|dir|dır|tir|tır|mez|maz|ir|ur|er|ar)\.$/u.test(text)) * 3 +
        Number(text.length > 65);
      candidates.push({
        text,
        score,
        title,
        question:
          goal && heading ? title + " deneyinde neyi araştırıyoruz?" : question || undefined,
      });
    }
  }
  const [a, b] = candidates.sort((a, b) => b.score - a.score);
  if (!a) return;
  return {
    c,
    title: a.title,
    definition: a.text,
    why: b && terms(b.text).some((t) => terms(a.text).includes(t)) ? b.text : "",
    example: "",
    question: a.question,
    score: a.score,
  };
}
export function readingNotes(chunks: readonly Chunk[], concepts = courseConcepts(chunks)): Note[] {
  const structured = new Set(concepts.map((p) => p.c.sourceId));
  const best = new Map<string, NonNullable<ReturnType<typeof prose>>>();
  for (const c of chunks) {
    if (structured.has(c.sourceId)) continue;
    const p = prose(c);
    const key = JSON.stringify([c.sourceId, c.pageNumber || c.refIndex]);
    if (p && p.score > (best.get(key)?.score ?? -1)) best.set(key, p);
  }
  // Short pasted passages and glossary entries can share one physical page.
  const multiple = new Set<string>();
  const visited = new Set<string>();
  for (const c of chunks) {
    if (visited.has(c.sourceId)) multiple.add(c.sourceId);
    visited.add(c.sourceId);
  }
  for (const c of chunks) {
    if (structured.has(c.sourceId) || c.pdf !== false || multiple.has(c.sourceId)) continue;
    const entries = sanitizeUntrustedChunkText(c.content).split(
      /\n+|(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ])/u,
    );
    for (const [i, line] of entries.entries()) {
      const text = line.replace(/^[\p{Co}•◦▪–\s]+/gu, "").trim();
      if (text.length < 18 || text.length > 350 || /[{}<>]|\p{Co}/u.test(text)) continue;
      const title = text.split(/[:=]/)[0]!.trim().split(/\s+/).slice(0, 5).join(" ").slice(0, 70);
      if (title.length < 2 || !/[\p{L}]/u.test(title)) continue;
      best.set(c.chunkId + "-" + i, {
        c,
        title,
        definition: text,
        why: "",
        example: "",
        question: undefined,
        score: 0,
      });
    }
  }
  const seen = new Set<string>();
  return [...concepts, ...best.values()]
    .sort((a, b) => a.c.refIndex - b.c.refIndex)
    .filter((p) => {
      const key = JSON.stringify([p.c.sourceId, lower(p.definition)]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Preserve experiment aims and labelled definitions before filling the remaining slots.
export function sampleNotes(notes: Note[], size: number): Note[] {
  if (notes.length <= size) return notes;
  const groups = new Map<string, Note[]>();
  for (const n of notes) {
    const group = groups.get(n.c.sourceId) ?? [];
    group.push(n);
    groups.set(n.c.sourceId, group);
  }
  if (groups.size > 1) {
    const parts = [...groups.values()];
    const quota = parts.map(() => 0);
    let remaining = size;
    while (remaining > 0) {
      for (const [i, g] of parts.entries())
        if (remaining && quota[i]! < g.length) {
          quota[i] = quota[i]! + 1;
          remaining--;
        }
    }
    return parts.flatMap((g, i) => (quota[i] ? sampleNotes(g, quota[i]!) : []));
  }
  const important = notes.filter((n) => (n.score ?? 0) >= 5);
  if (important.length >= size) return spread(important, size);
  const rest = notes.filter((n) => !important.includes(n));
  return [...important, ...spread(rest, size - important.length)].sort(
    (a, b) => a.c.refIndex - b.c.refIndex,
  );
}
