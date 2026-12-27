import { courseConcepts } from "./course";
import { assemble, cited } from "./brief";
import { nameOf, plain, pageText, matches, roots, sentences } from "./passage";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import type { Answer } from "./evidence";

const words = (s: string) =>
  roots(s).filter(
    (w) =>
      !/^(veya|daha|nasi|gibi|biri|her|hata|kull|ayni|sebe|orne|dest$|destekle|elle|yapi|yap|iski|yazm|veri)$/.test(
        w,
      ),
  );
const trim = (s: string) => s.replace(/[\s.]+$/, "");
const label = (s: string) => plain(s).replace(/^llm$/, "model");
const alias = (c: Chunk) =>
  plain(pageText(c).match(/Teknik kavram\s*[•·]\s*([^\n]+)/iu)?.[1] ?? "");
const contains = (q: string, t: string) => t.length >= 2 && (" " + q + " ").includes(" " + t + " ");
export function isRelation(q: string) {
  return /baglanti\w* kur|baglam\w* nasil|gorev\w* paylas|sorumlu\w*|ayni risk|ortak ilke|ilkeye bagla|iki (?:ders|belge|kaynak)\w*|hata (?:sebep|sebeb|neden)|agirlik\w*|rol\w* dagit|ornek\w* ortak/.test(
    q,
  );
}

// Append title and subtitle matches for the individual concepts, plus ordered
// teaching sections such as role lists. Never rank a generated statement as evidence.
export function supplements(q: string, body: string) {
  const lines = body
    .split("\n")
    .slice(0, 5)
    .map(plain)
    .filter((t) => t.length > 1 && !/^hafta \d+/.test(t));
  const title = lines[0] ?? "";
  const translated =
    lines.find((l) => l.startsWith("teknik kavram "))?.slice("teknik kavram ".length) ?? "";
  const heading =
    contains(q, title) ||
    contains(q, translated) ||
    (translated.length >= 4 && matches(q, roots(translated)) > 0);
  const terms = words(q);
  const bodyText = plain(body);
  const verbs =
    /gorev|calistir|yetki|islem|secim/.test(q) && /ne yapar|gorev|sorumluluk/.test(title);
  const errors = /hata|kontrol|dogrula/.test(q) && /hata|risk|hallucin|sorun|sinir/.test(title);
  const related = matches(bodyText, terms);
  return (
    Number(heading) * 8 +
    Number(verbs || errors) * 4 +
    matches(title, terms) * 2 +
    Math.min(related, 5)
  );
}

function splitSections(c: Chunk) {
  const lines = pageText(c)
    .split("\n")
    .map((s) => s.trim())
    .filter((l) => !/^hafta \d+/.test(plain(l)) && l.length > 1);
  const heading = plain(lines.shift() ?? "");
  if (!/ne yapar|gorev|sorumlu|ayni sey|fark|karsilastir|roller/.test(heading)) return [];
  const groups: { role: string; facts: string[] }[] = [];
  for (const line of lines) {
    const key = label(line);
    if (line.length < 35 && key && contains(heading, key)) groups.push({ role: line, facts: [] });
    else if (line.length >= 8) groups.at(-1)?.facts.push(line);
  }
  return groups.filter((r) => r.facts.length);
}
export function relationshipAnswer(input: readonly Chunk[], question: string): Answer | undefined {
  const q = plain(question);
  if (!isRelation(q)) return;
  const chunks = [...input].sort(
    (a, b) => a.sourceTitle.localeCompare(b.sourceTitle, "tr") || a.pageNumber - b.pageNumber,
  );
  const concepts = courseConcepts(chunks);
  const terms = words(q);
  const relevant = concepts.filter((p) => contains(q, plain(p.title)) || contains(q, alias(p.c)));
  for (const c of chunks) {
    const groups = splitSections(c);
    if (groups.length < 2) continue;
    // A property of the first subject must not be attributed to the second.
    if (/agirlik|egitim|egitmis|degistirir mi/.test(q)) {
      const own = groups.find(
        (g) => contains(q, label(g.role)) && g.facts.some((t) => matches(t, terms) > 0),
      );
      const other = groups.find((g) => g !== own);
      if (own && other) {
        const best = (ss: string[]) =>
          ss.slice().sort((a, b) => matches(b, terms) - matches(a, terms))[0]!;
        const fact = best(own.facts);
        if (!matches(fact, terms)) continue;
        return assemble([
          cited(
            "**" +
              own.role +
              "** · " +
              trim(fact) +
              ". " +
              (own.facts[0] !== fact ? trim(own.facts[0]!) + "." : ""),
            c,
          ),
          cited("**" + other.role + "** · " + trim(best(other.facts)) + ".", c),
        ]);
      }
    }
    const chooser = groups.find((g) => g.facts.some((t) => /secebil|secimi yapar/.test(plain(t))));
    const executor = groups.find((g) => g.facts.some((t) => /calistirir|yurutur/.test(plain(t))));
    if (!chooser || !executor || chooser === executor) continue;
    const selection = chooser.facts.find((t) => /secebil|secimi yapar/.test(plain(t)))!;
    const execute = executor.facts.find((t) => /calistirir|yurutur/.test(plain(t)))!;
    const auth = executor.facts.find((t) => /yetki|izin/.test(plain(t)));
    if (/yetki|izin/.test(q) && auth) {
      const permission = concepts.find(
        (p) =>
          p.c.sourceId !== c.sourceId &&
          /yetki|izin/.test(alias(p.c) + " " + plain(p.title)) &&
          /eris|izin/.test(plain(p.definition)),
      );
      if (!permission) continue;
      return assemble([
        cited(
          "**" + chooser.role + "** · " + selection + ". **" + executor.role + "** · " + auth + ".",
          c,
        ),
        cited(permission.title + " · " + permission.definition, permission.c),
        cited("**Çıkarım** · Araç seçimi tek başına yetki onayı sayılmaz.", c, permission.c),
      ]);
    }
    const client = relevant.find(
      (p) =>
        p.c.sourceId !== c.sourceId &&
        /isteyen|istegi baslat/.test(plain(p.definition + " " + p.why)),
    );
    if (client && /api|istek/.test(plain(execute))) {
      return assemble([
        cited(
          "**" +
            chooser.role +
            "** · " +
            selection +
            ". **" +
            executor.role +
            "** · " +
            execute +
            ".",
          c,
        ),
        cited(client.title + " · " + client.definition, client.c),
        cited(
          "**Çıkarım** · Dış servise isteği " +
            executor.role +
            " başlattığında bu ilişkide istemci rolünü üstlenir.",
          client.c,
          c,
        ),
      ]);
    }
  }
  // Look for the same concept illustrated by different examples.
  if (/risk|ilke|ornek/.test(q)) {
    const examples = concepts.filter((p) => p.example && matches(p.example, terms) >= 1);
    const pairs = examples
      .flatMap((a, i) =>
        examples
          .slice(i + 1)
          .filter((b) => a.c.sourceId !== b.c.sourceId && plain(a.title) === plain(b.title))
          .map((b) => ({ a, b, score: matches(a.example + " " + b.example, terms) })),
      )
      .sort((a, b) => b.score - a.score);
    const pair = pairs[0];
    if (pair && pair.score >= 2 && matches(pair.a.definition, words(pair.b.definition)) >= 2) {
      const { a, b } = pair;
      return assemble([
        cited("**Ortak ilke · " + a.title + "** — " + a.definition, a.c, b.c),
        ...[a, b].map((p) => cited("**" + nameOf(p.c) + "** · " + p.example, p.c)),
      ]);
    }
  }
  // Combine an explicit caution with independent failure modes, without
  // turning a related definition into a causal explanation.
  if (/hata|neden|sebeb/.test(q) && /kontrol|dogrula|uyari/.test(q)) {
    const warning = relevant.find((p) => /dogrulan|kontrol edil|teyit/.test(plain(p.why)));
    if (warning) {
      for (const c of chunks.filter((c) => c.sourceId !== warning.c.sourceId)) {
        const failures = sentences(c).filter(
          (t) => /yanlis|hata|celis|olmayan/.test(plain(t)) && /[.]$/.test(t) && !t.includes("?"),
        );
        if (failures.length < 2 || !matches(pageText(c), terms)) continue;
        return assemble([
          cited(warning.why, warning.c),
          ...failures.slice(0, 2).map((t, i) => cited(i + 1 + ". " + t, c)),
        ]);
      }
    }
  }
  // A definition explicitly referring to another concept is stronger than
  // an arbitrary pair of sentences containing common words.
  for (const first of relevant) {
    const second = relevant.find(
      (p) => p.c.sourceId !== first.c.sourceId && contains(plain(first.definition), plain(p.title)),
    );
    if (second && /baglam|baglanti|ilisk/.test(q)) {
      const link = plain(first.definition);
      const join = /eklen|dahil|katil/.test(link) && /baglam/.test(plain(second.definition));
      if (join && /bilgi|icerik/.test(link) && /getir|bulun|secil/.test(link)) {
        const timing = /cevap uretmeden once|yanit vermeden once/.test(link)
          ? "yanıt üretilmeden önce "
          : "";
        return assemble([
          cited(
            first.title + " ile bulunan ilgili içerik " + timing + second.title + " içine eklenir.",
            first.c,
          ),
          cited(
            "**Çıkarım** · Böylece model, talimatı yorumlarken kaynaklardan gelen bilgiyi de bağlam olarak kullanabilir.",
            first.c,
            second.c,
          ),
        ]);
      }
      return assemble([
        cited("**" + first.title + "** · " + first.definition, first.c),
        cited("**" + second.title + "** · " + second.definition, second.c),
      ]);
    }
  }
}
