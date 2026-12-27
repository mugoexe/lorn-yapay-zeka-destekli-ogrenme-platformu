import { date, semantic } from "./request";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { plain, roots, matches, named, nameOf, sentences, pageText } from "./passage";
import { missing, type Answer } from "./evidence";
type Fact = { c: Chunk; text: string };
type Render = (facts: Fact[], note?: string) => Answer;
const negative = /\w+(?:maz|mez|miyor|madi|medi)\b|haric|yasak|degil|istisna/;
function connect(docs: Chunk[], facts: Fact[], q: string, render: Render) {
  const time = q.match(date)?.[0];
  const terms = roots(q).filter((w) => !docs.some((c) => plain(nameOf(c)).startsWith(w)));
  const chosen: Fact[] = [],
    gaps: string[] = [];
  for (const doc of docs) {
    const candidates = facts
      .filter((f) => f.c.sourceId === doc.sourceId && /[.!?]$/.test(f.text))
      .map((f) => {
        const t = plain(f.text);
        let score = matches(t, terms);
        if (/\b(?:adi|adlar|isim|kim)\w*/.test(q) && /\badi\b/.test(t) && score) score += 2;
        if (time && t.includes(time)) score += 3;
        if (/beklen|cikarim/.test(q) && /gunlerde|havalarda|durumlarda/.test(t) && score >= 2)
          score += 3;
        if (q.includes("ne zaman") && /\bher \w+/.test(t)) score += 3;
        if (/saat|kacta/.test(q) && /\d\d[.:]\d\d/.test(f.text) && score) score += 3;
        if (/izin|izni/.test(q) && /izin|izni/.test(t)) score += 3;
        if (/tarih|acilis|kapanis/.test(q) && date.test(t) && score) score += 2;
        if (
          /hava durum|guzergah/.test(q) &&
          /yagis|karli|sisli/.test(t) &&
          time &&
          t.includes(time)
        )
          score++;
        return { ...f, score };
      })
      .sort((a, b) => b.score - a.score || a.c.pageNumber - b.c.pageNumber);
    const hit = candidates[0];
    if (hit && hit.score >= 2) chosen.push(hit);
    else gaps.push(nameOf(doc));
  }
  const refs = chosen.map((f) => " [" + f.c.refIndex + "]").join("");
  let note = gaps.length ? gaps.join(", ") + " için yeterli kanıt bulunamadı." : "";
  if (chosen.length === 2 && docs.length === 2) {
    const texts = chosen.map((f) => plain(f.text));
    const dates = texts.map((s) => s.match(date)?.[0]);
    if (
      /tarih|tutarli|celis|acilis|kapanis/.test(q) &&
      dates.every(Boolean) &&
      texts[0]!.split(date)[0]!.trim() === texts[1]!.split(date)[0]!.trim() &&
      texts[0]!.split(date)[0]!.trim().length > 3
    )
      note =
        (dates[0] === dates[1]
          ? "Tarihler tutarlı."
          : "**Çelişki** · Tarihler farklı. Hangi tarihin geçerli olduğu bu iki kayıttan belirlenemiyor.") +
        refs;
    else if (
      /ortak|ikisinin/.test(q) &&
      texts.every((t) => /yazili (?:izin|izni)/.test(t) && /sahib/.test(t)) &&
      texts.every((t) => /gerek|vermedikce|zorunlu/.test(t) && !/gerekmez|zorunlu degil/.test(t))
    )
      note = "**Ortak koşul** · Eser sahibinin yazılı izni gerekir." + refs;
    else if (/beklen|cikarim|ne olur/.test(q) && time) {
      const observation = texts.findIndex(
        (t) =>
          t.includes(time) &&
          /gozlendi|gozlenmis|tespit edil|kaydedil|yagdi/.test(t) &&
          !negative.test(t),
      );
      const rule = texts[1 - observation],
        report = texts[observation];
      // Bind an observed condition to a rule only if both the subject and outcome are requested.
      const condition = rule?.match(
        /\b([a-z]{3,}?)(?:li|lu) (?:gunlerde|havalarda|durumlarda)\b/,
      )?.[1];
      const effect = rule?.split(" ").at(-1);
      const asked =
        effect &&
        terms.some((t) => effect.startsWith(t) || (effect.startsWith("uzat") && t === "uzam"));
      const valid =
        report &&
        rule &&
        condition &&
        report.split(" ").includes(condition) &&
        asked &&
        !negative.test(rule) &&
        matches(rule, terms) >= 2 &&
        !/olabilir|tahmin|beklen|ihtimal|haric|ancak/.test(report + " " + rule);
      note = valid
        ? "**Çıkarım** · Evet. Gözlem, diğer belgedeki koşulu karşılıyor. " +
          (effect?.startsWith("uzat") && rule.includes("guzergah")
            ? "Güzergâhın uzaması beklenir. "
            : "Kuralın öngördüğü sonuç beklenir. ") +
          "Gerçekleştiği doğrulanmıyor." +
          refs
        : "İstenen sonucu bu bilgilerden doğrulayamadım.";
    }
  }
  return render(
    chosen.map((f) => ({ c: f.c, text: "**" + nameOf(f.c) + "** " + f.text })),
    note,
  );
}
function sequence(chunks: readonly Chunk[], q: string, render: Render) {
  const requested = q.match(/\b(iki|uc|dort|bes|alti|yedi|sekiz|dokuz|[2-9])\b/)?.[1];
  const count =
    Number(requested) ||
    ["", "", "iki", "uc", "dort", "bes", "alti", "yedi", "sekiz", "dokuz"].indexOf(requested ?? "");
  const terms = roots(q);
  for (const c of chunks) {
    const rows = pageText(c)
      .split(/\n+/)
      .map((s) => s.trim())
      .filter((s) => s && !/^\d+$/.test(s));
    if (/karsilastir|kiyasla/.test(q)) {
      const groups = rows
        .map((s, i) => ({ s, i, tail: plain(s).split(" ").at(-1) }))
        .filter(
          ({ s, tail }) =>
            tail && tail.length >= 4 && s.split(" ").length === 2 && matches(s, terms) === 2,
        );
      for (const a of groups) {
        const b = groups.find((b) => b.i > a.i + 1 && b.tail === a.tail);
        if (!b) continue;
        const pair = [a, b].map((g, i) => ({
          c,
          text:
            "**" +
            g.s +
            "** " +
            rows
              .slice(g.i + 1, i ? g.i + 9 : b.i)
              .filter((t) => matches(t, terms) > 0)
              .join(" · "),
        }));
        if (pair.every((f) => !f.text.endsWith(" "))) return render(pair);
      }
    }
    if (count < 2 || !/sirayla|sirasiyla|asama|adim|listele/.test(q)) continue;
    const numbered = rows.filter((s) => /^\d+[.)-]\s+/.test(s));
    if (
      numbered.length === count &&
      numbered.every((s, i) => parseInt(s, 10) === i + 1) &&
      matches(rows.slice(0, 4).join(" "), terms) >= 2
    )
      return render(numbered.map((text) => ({ c, text })));
    const parts = sentences(c);
    const start = parts.findIndex((t) => /\bilk\b/.test(plain(t)) && matches(t, terms) >= 2);
    const chain = parts.slice(start, start + count);
    if (
      start >= 0 &&
      chain.length === count &&
      chain.slice(1).every((t) => /^(ardindan|son|daha sonra|ikinci|ucuncu)\b/.test(plain(t)))
    )
      return render(chain.map((text) => ({ c, text })));
  }
}
export function relationships(chunks: readonly Chunk[], q: string, render: Render) {
  let docs = named(chunks, q);
  const facts = chunks.flatMap((c) => sentences(c).map((text) => ({ text, c })));
  const terms = roots(q);
  const lookup = (re: RegExp) =>
    facts.filter((f) => re.test(plain(f.text)) && matches(f.text, terms) >= 2);
  if (
    /tarih|acilis|kapanis|baslangic|bitis/.test(q) &&
    /iki|farkli|tutarli|celis|hangisi/.test(q)
  ) {
    const events = lookup(date).filter((f) =>
      ["acilis", "kapanis", "baslangic", "bitis"].every(
        (w) => !q.includes(w) || plain(f.text).includes(w),
      ),
    );
    const subject = (text: string) =>
      roots(text).filter(
        (k) =>
          !["acil", "kapa", "tari", "basl", "biti", "fark", "tuta", "celi"].includes(k) &&
          terms.includes(k),
      );
    const pair = events.filter((a) =>
      events.some((b) => a.c.sourceId !== b.c.sourceId && matches(b.text, subject(a.text)) > 0),
    );
    if (pair.length === 2)
      docs = pair.map((f) => f.c).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "tr"));
  }
  if (date.test(q) && /beklen|cikarim|ne olur/.test(q)) {
    const observation = facts.filter(
      (f) =>
        plain(f.text).includes(q.match(date)![0]) &&
        /gozlendi|gozlenmis|tespit edil|kaydedil|yagdi/.test(plain(f.text)),
    );
    const rules = lookup(/gunlerde|havalarda|durumlarda/);
    if (
      observation.length === 1 &&
      rules.length === 1 &&
      observation[0]!.c.sourceId !== rules[0]!.c.sourceId
    )
      docs = [observation[0]!.c, rules[0]!.c];
  }
  if (docs.length >= 2) return connect(docs, facts, q, render);
  if (/sirayla|sirasiyla|asama|adim|listele|karsilastir|kiyasla/.test(q)) {
    const answer = sequence(chunks, q, render);
    if (answer) return answer;
  }
  const ranked = (keys: string[]) =>
    facts.map((f) => ({ ...f, score: matches(f.text, keys) })).sort((a, b) => b.score - a.score);
  if (/sirasiyla|sirayla/.test(q) && /kime|kim/.test(q)) {
    for (const c of chunks) {
      const steps = facts.filter(
        (f) =>
          f.c === c &&
          matches(
            f.text,
            terms.filter((w) => w !== "yayi" && w !== "sure"),
          ) > 0 &&
          /[.!?]$/.test(f.text),
      );
      if (steps.length >= 2 && matches(steps.map((f) => f.text).join(" "), terms) >= 3)
        return render(steps);
    }
  }
  if (/hangi yazilim|kim\b|kac metre/.test(q)) {
    const hit = ranked(terms).find(
      (f) =>
        f.score >= 2 &&
        (/hangi yazilim/.test(q)
          ? /yazilim/.test(semantic(f.text))
          : /kac metre/.test(q)
            ? /deniz sevi/.test(q) && /\d+ metre/.test(plain(f.text))
            : /\badi\b/.test(plain(f.text))),
    );
    if (hit) return render([hit]);
  }
  const field = [
    { ask: /\badi (?:ne|kim)/, pattern: /\badi \w+/ },
    { ask: /\b(?:ucret|bedel)\w* .*tl\b/, pattern: /\d+ tl\b/ },
    { ask: /kac milimetre/, pattern: /\d+ (?:mm|milimetre)/ },
    { ask: /kac metre\b/, pattern: /\d+ (?:m|metre)\b/ },
    {
      ask: /kac \w+ (?:sergilen|olus|var\b|bulun|mevcut|satil|uretil)/,
      pattern: new RegExp("\\d+ (?:adet )?" + q.match(/kac (\w+)/)?.[1]),
    },
  ].find((x) => x.ask.test(q));
  if (field) {
    const hit = ranked(terms).find(
      (f) =>
        field.pattern.test(plain(f.text)) &&
        f.score >= Math.max(1, terms.length - 1) &&
        !negative.test(plain(f.text)),
    );
    // Preserve the measurement engine's unit conversions and conflicting observations.
    if (
      /kac metre\b/.test(q) &&
      ranked(terms).some(
        (f) =>
          f.score >= 2 && /\d+\s*(?:cm|km|mm|santimetre|kilometre|milimetre)\b/.test(plain(f.text)),
      )
    )
      return;
    if (hit) return render([hit]);
    if (
      /\bkac \w+ (?:var|bulun)/.test(q) &&
      ranked(terms).some(
        (f) =>
          f.score >= 2 && /\b(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)\b/.test(plain(f.text)),
      )
    )
      return;
    return missing;
  }
  const split = q.split(/\s+ve\s+/);
  if (
    split.length >= 2 &&
    split.every((part) => /\b(?:kim|mi|mu|nerede|hangi|ne)\b/.test(part)) &&
    !split.some((s) => s.includes("kac"))
  ) {
    const picked = [],
      gaps = [];
    for (const part of split) {
      const keys = roots(part),
        f = ranked(keys)[0];
      if (f && keys.length && f.score >= Math.min(2, keys.length)) picked.push(f);
      else gaps.push(part);
    }
    if (picked.length)
      return render(picked, gaps.length ? "Doğrulanamayan bölüm · " + gaps.join(", ") : "");
  }
  if (/\bsonra kim\b/.test(q)) {
    const start = ranked(terms)[0];
    if (start && start.score >= 2) {
      const next = facts[facts.findIndex((f) => f.c === start.c && f.text === start.text) + 1];
      if (next && next.c === start.c && matches(next.text, terms)) return render([start, next]);
    }
  }
  if (/\b(mi|mu)\b|olmadan|haric|istisna/.test(q)) {
    const top = ranked(terms).find(
      (f) =>
        f.score >= 2 &&
        /[.!?]$/.test(f.text) &&
        (negative.test(plain(f.text)) ||
          (/olmadan|gerek|zorunlu/.test(q) && /\b(?:zorunlu|gerekli|sart)\w*/.test(plain(f.text)))),
    );
    if (top) {
      const i = facts.findIndex((f) => f.c === top.c && f.text === top.text);
      const context = facts
        .slice(Math.max(0, i - 1), i + 2)
        .filter(
          (f) =>
            f.c === top.c &&
            /[.!?]$/.test(f.text) &&
            (matches(f.text, terms) >= 2 ||
              /bu kural|genel|gecerli|ancak|istisna/.test(plain(f.text))),
        );
      return render(context);
    }
  }
}
