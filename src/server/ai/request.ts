import { plain, roots, matches, sentences } from "./passage";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import type { Answer } from "./evidence";
export const date =
  /\b\d{1,2} (?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?: \d{4})?\b/;
export function semantic(s: string) {
  return plain(s)
    .replace(/\bprogram([ia]?)\b/g, "yazilim$1")
    .replace(/\bbozuk\b/g, "arizali")
    .replace(/olcum yoksa/g, "eksik deger")
    .replace(/\b0\b/g, "sifir")
    .replace(/yagmur\w*/g, "yagis")
    .replace(/yolun\b/g, "guzergahin")
    .replace(/hangi durak\w*/g, "hangi duragindan")
    .replace(/kisi sig\w*/g, "kisi kapasitesi")
    .replace(/beklemeli/g, "beklenir")
    .replace(/ayri ayri anlat/g, "karsilastir")
    .replace(/dersimde/g, "egitim amaciyla")
    .replace(/izin almadan/g, "izin olmadan");
}
const interrogative = /\b(kac\w*|kim\w*|nerede\w*|hangi\w*|ne|mi\w*|mu\w*|nasil\w*)\b/;
export function requestOf(question: string) {
  const q = semantic(question);
  const parts = question
    .split(/\?+/)
    .flatMap((s) => {
      const halves = semantic(s).split(/\s+(?:ve|ayrica)\s+/);
      return halves.every((a) => interrogative.test(a)) ? halves : [semantic(s)];
    })
    .filter((s) => interrogative.test(s));
  return {
    q,
    parts: parts.length > 1 ? parts.slice(0, 5) : [q],
    time: q.match(date)?.[0],
    ordinal: q
      .match(/\b(ilk|son) (vapur|sefer|otobus|tren|ucus|ders|sinav|arac|oturum|feribot)\w*/)
      ?.slice(1),
    fields: [
      /abonman/,
      /lisans bedel/,
      /satis fiyat/,
      /ruzgar hiz/,
      /goreve baslama/,
      /yenileme bedel/,
      /basvuru ucret/,
    ].filter((re) => re.test(q)),
  };
}
export function compatible(question: string, text: string) {
  const { q, time, ordinal, fields } = requestOf(question);
  const lines = text.split(/\n|(?<=[.!?])\s+/).map(semantic);
  if (time && !lines.some((s) => (" " + s + " ").includes(" " + time + " "))) return false;
  if (ordinal && !lines.some((s) => s.includes(ordinal.join(" ")))) return false;
  const tariff = q.match(
    /\b(ogrenci|cocuk|yetiskin|tam|indirimli|aylik|haftalik|yillik) (bilet|abonman|tarife|kart)\w*/,
  );
  if (
    tariff &&
    !lines.some(
      (s) =>
        s.includes(tariff[1]! + " " + tariff[2]!) ||
        (s.includes(tariff[1]! + " ") && s.includes("tl") && /birlikte|topla/.test(q)),
    )
  )
    return false;
  if (fields.some((re) => !lines.some((s) => re.test(s)))) return false;
  const qualifier = q.match(/\b(bagis|satin al|hediye|hibe|devir|ithal)\w* (?:gel|al|edin)/)?.[1];
  if (
    qualifier &&
    /kac|sayisi/.test(q) &&
    !lines.some((s) => s.includes(qualifier) && /\d/.test(s) && matches(s, roots(q)) >= 2)
  )
    return false;
  return true;
}
export function verified(question: string, a: Answer, chunks: readonly Chunk[]) {
  const ids = new Set(a.usedCitationIndices);
  const inline = [...a.answerMarkdown.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
  const cited = chunks.filter((c) => ids.has(c.refIndex));
  if (
    !ids.size ||
    inline.some((id) => !ids.has(id)) ||
    [...ids].some((i) => !inline.includes(i) || !cited.some((c) => c.refIndex === i))
  )
    return false;
  const body = cited.flatMap(sentences).join("\n");
  if (!compatible(question, body) || !compatible(question, a.answerMarkdown)) return false;
  const count = plain(question).match(
    /\b(iki|uc|dort|bes|alti|[2-9]) (?:tur|bilesen|oge|adim|basamak|asama|madde)\w*/,
  )?.[1];
  if (count) {
    const n = Number(count) || ["", "", "iki", "uc", "dort", "bes", "alti"].indexOf(count);
    if (a.answerMarkdown.split(/,\s+| ve |\n| · |→| \+ |; /).length < n) return false;
  }
  return true;
}
