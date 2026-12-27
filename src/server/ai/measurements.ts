import { fold, lexicalMatches } from "../documents/turkish";
import { missing, type Answer, type focus } from "./evidence";

const norm = (s: string) => fold(s.toLocaleLowerCase("tr"));
const attributes = [
  /sicakli[kğg]/,
  /nem\b|nemi\b/,
  /hiz(?:i|in)?\b/,
  /basinc/,
  /kontenjan/,
  /yagis/,
  /agirli[gk]/,
  /uzunlu[gk]/,
  /yuksekli[gk]/,
  /ucret/,
  /maliyet/,
  /fiyat/,
  /nufus/,
  /ogrenci sayi/,
  /derinli[gk]/,
];
const valuePattern =
  /(-?\d+(?:[.,]\d+)?)\s*(°c|derece|kisi|ogrenci|katilimci|litre|metre|dakika|saniye|tl\b|lira|kg\b|gram|km\b|cm\b|mm\b|puan|gun|adet|yuzde|%|kwh|milyon|bin\b)/g;
const timePattern =
  /\b(?:\d{1,2}[:.]\d{2}|\d{4}|\d{1,2}\s+(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik))\b/g;
const version = /\b(tasla[kğg]|onceki|eski|ilk\s+(?:surum|karar|rapor))/;
const replacement = /yerini al|gecersiz kil|yururlukten kaldir|guncellen|revize edil/;
const scaled: Record<string, number> = { mm: 0.001, cm: 0.01, metre: 1, km: 1000 };
const months = "ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik";
const calendar = new RegExp(
  "^(?:" + months + "|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)$",
);
function city(text: string) {
  if (/(?:şehir|kent|il)\s*[:=]\s*\p{Lu}|\p{Lu}\p{L}{2,} (?:şehrinde|ilinde|kentinde)/u.test(text))
    return true;
  return Array.from(text.matchAll(/(\p{Lu}\p{L}{2,})['’](?:de|da|te|ta)(?!\p{L})/gu)).some(
    (m) => !calendar.test(norm(m[1]!)),
  );
}
// Separate decimal commas from clause boundaries. Never assign two quantities to one field.
function observation(text: string, attr: RegExp | undefined) {
  const clauses = norm(text).split(/[,;]\s+|\s+(?:ve|ancak|oysa|ise de)\s+/);
  const candidates = attr ? clauses.filter((c) => attr.test(c) && /\d/.test(c)) : [];
  const clause = candidates.length === 1 ? candidates[0]! : norm(text);
  return clause.replace(/(?:%|yuzde\s+)(\d+(?:[.,]\d+)?)/g, "$1%");
}
const quote = (s: string) => s.replace(/\[(\d+)\]/g, "($1)");
// Only decide comparable, explicit observations here. Keep numbers in dates out of arithmetic.
export function measuredAnswer(
  passages: ReturnType<typeof focus>,
  question: string,
): Answer | undefined {
  const q = norm(question);
  if (!passages.length || /\btoplam\b/.test(q)) return;
  const best = passages.filter((p) => p.hits > 0).sort((a, b) => b.hits - a.hits);
  const attr = attributes.find((r) => r.test(q));
  const change =
    /azald|artti|azalma|artis|dus(?:tu|us)|yukseld|degisti/.test(q) && /kac|ne kadar|fark/.test(q);
  const conflict = /celisk|tutarsiz|uyusmaz/.test(q);
  const loc = /hangi (?:sehir|il\b|ilde|kent)/.test(q);
  const named = q.match(
    /\b([a-z]{3,})\s+(?:istasyon|bolge|kampus|salon|depo|okulu|sinif|grubu|merkez|tesisi)/,
  )?.[1];
  if (loc) {
    const match = best.find((p) => (!named || lexicalMatches(p.best, named)) && city(p.best));
    if (!match)
      return { ...missing, answerMarkdown: "Seçili kaynaklarda şehir bilgisi bulunamadı." };
    return {
      answerMarkdown: quote(match.best) + " [" + match.refIndex + "]",
      usedCitationIndices: [match.refIndex],
    };
  }
  if (!change && !conflict && !/kac|ne kadar|kesin|hangi deger|nedir/.test(q)) return;
  if (!attr && !change && !conflict) return;
  const times = q.match(timePattern) ?? [];
  const requested = q.match(
    /kac\s+(kisi|derece|ogrenci|puan|katilimci|litre|dakika|saniye|tl|adet|kg|metre|km|cm|mm|lira)/,
  )?.[1];
  const records = best.flatMap((p) =>
    p.content.split(/(?<=[.!?])\s+/u).flatMap((text) => {
      const line = norm(text);
      if (named && !lexicalMatches(line, named)) return [];
      if (attr && !attr.test(line)) return [];
      if (!change && times.some((t) => !line.includes(t))) return [];
      const clause = observation(text, attr);
      const marks = Array.from(clause.matchAll(valuePattern));
      if (marks.length !== 1) return [];
      const m = marks[0]!;
      if (
        /\b(?:degil\w*|yanlis\w*|gecersiz\w*|olmad\w*|olculmedi|kaydedilmedi)\b/.test(
          clause.slice(m.index),
        )
      )
        return [];
      const rawUnit = m[2] === "°c" ? "derece" : m[2]!;
      const raw = Number(m[1]!.replace(",", "."));
      const convert = !!(
        requested &&
        rawUnit !== requested &&
        scaled[rawUnit] &&
        scaled[requested]
      );
      if (requested && rawUnit !== requested && !convert) return [];
      const unit = convert ? requested! : rawUnit;
      const value = convert ? Number(((raw * scaled[rawUnit]!) / scaled[unit]!).toFixed(9)) : raw;
      if (!Number.isFinite(value)) return [];
      const conversion = convert
        ? " · Dönüşüm **" +
          value.toLocaleString("tr", { maximumFractionDigits: 9 }) +
          " " +
          unit +
          "**"
        : "";
      const prefix = clause
        .slice(0, m.index)
        .replace(/^(?:ilk|ikinci|yeni|eski) (?:kayitta|raporda) /, "")
        .trim();
      const scope = prefix.split(/\s+/).sort().join(" ");
      return [
        {
          p,
          text,
          line,
          value,
          unit,
          scope,
          conversion,
          version: norm(p.sourceTitle + " " + p.content),
          times: line.match(timePattern) ?? [],
        },
      ];
    }),
  );
  if (!records.length) {
    if (
      attr &&
      !best.some((p) => attr.test(norm(p.best)) && (!named || lexicalMatches(p.best, named)))
    )
      return missing;
    if (
      (attr && best.some((p) => /degil|olmad|olculmedi/.test(norm(p.best)))) ||
      change ||
      conflict ||
      (requested && attr) ||
      (times.length && attr)
    )
      return missing;
    return;
  }
  const chosen = records[0]!;
  const cite = (r: typeof chosen) => quote(r.text) + " [" + r.p.refIndex + "]" + r.conversion;
  const newer = records.filter((r) => replacement.test(r.version));
  const older = records.filter((r) => !replacement.test(r.version) && version.test(r.version));
  const updated = newer.length === 1 ? newer[0] : undefined;
  if (
    updated &&
    older.length === 1 &&
    records.length === 2 &&
    attr &&
    updated.unit === older[0]!.unit &&
    (named ||
      updated.scope.split(" ").slice(-2).join(" ") ===
        older[0]!.scope.split(" ").slice(-2).join(" "))
  ) {
    const old = older[0]!;
    if (change) {
      const difference = Number((updated.value - old.value).toFixed(6));
      const trend = difference < 0 ? "azaldı" : difference > 0 ? "arttı" : "değişmedi";
      const fmt = (n: number) => n.toLocaleString("tr", { maximumFractionDigits: 6 });
      return {
        answerMarkdown:
          cite(old) +
          "\n" +
          cite(updated) +
          "\nDeğişim **" +
          fmt(updated.value) +
          " − " +
          fmt(old.value) +
          " = " +
          fmt(difference) +
          " " +
          (updated.unit === "kisi" ? "kişi" : updated.unit) +
          "**. Miktar " +
          trend +
          ".",
        usedCitationIndices: [old.p.refIndex, updated.p.refIndex],
      };
    }
    const active = version.test(q) ? old : updated;
    return { answerMarkdown: cite(active), usedCitationIndices: [active.p.refIndex] };
  }
  const peers = records.filter(
    (r) =>
      r.unit === chosen.unit && r.scope === chosen.scope && r.times.join() === chosen.times.join(),
  );
  const distinct = [...new Map(peers.map((r) => [r.value, r])).values()];
  if (distinct.length > 1) {
    const list = distinct.sort((a, b) => a.value - b.value).slice(0, 6);
    return {
      answerMarkdown:
        "**Kaynaklar çelişiyor.** Tek bir kesin değer belirlenemiyor.\n" +
        list.map(cite).join("\n"),
      usedCitationIndices: [...new Set(list.map((r) => r.p.refIndex))],
    };
  }
  if (
    change ||
    conflict ||
    (records.length > 1 && /kesin/.test(q) && new Set(records.map((r) => r.value)).size > 1)
  )
    return missing;
  if (attr && (records.length === 1 || peers.length === records.length))
    return { answerMarkdown: cite(chosen), usedCitationIndices: [chosen.p.refIndex] };
}
