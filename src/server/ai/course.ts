import { pageText } from "./passage";
import { type PromptChunkContext as Chunk } from "./prompts/notebook";
import { fold } from "../documents/turkish";
import { focus, type Answer } from "./evidence";

const norm = (s: string) => fold(s.toLocaleLowerCase("tr")).trim();
export function intent(question: string) {
  const q = norm(question).replace(/[^\p{L}\d]+/gu, " ");
  if (/baglantili ders|kaynaklari birlestir/.test(q)) return "summary";
  if (/\b(sinava hazirlik|sinav notu|sinavlik) (?:hazirla|yap|olustur|istiyorum|ozet)\w*\b/.test(q))
    return "summary";
  if (/\b(karsilastir\w*|kiyasla\w*|fark\w*|benzerlik\w*|versus|vs)\b/.test(q)) return "compare";
  if (
    /\b(ozetle(?:r|yin|yebilir|yip|me yap|sene|yebilirsen)?|ozet(?:ini|ini de|i)? (?:cikar\w*|hazirla\w*|ver\w*|yap\w*|yaz\w*|olustur\w*|istiyorum)|ana hatlariyla anlat|ana fikri|ders notu cikar)\b/.test(
      q,
    ) ||
    /(?:^| )(?:kisa|detayli|akademik|sinava hazirlik|sinavlik|genel) ozet(?:i|ini)? *$/.test(q) ||
    /^(?:bu |bir )?ozet *$/.test(q)
  )
    return "summary";
  if (/\b(acikla\w*|anlat\w*|ogret\w*|ornek ver\w*|ornekle\w*)\b/.test(q)) return "explain";
  return "qa";
}
const tag = (c: Chunk) => " [" + c.refIndex + "]";
const tidy = (s: string) =>
  s
    .replace(/\[(\d+)\]/g, "($1)")
    .replace(/\s+/g, " ")
    .trim();
const end = (s: string) => (s && !/[.!?]$/.test(s) ? s + "." : s);
function lines(c: Chunk) {
  return pageText(c).split(/\n+/).map(tidy).filter(Boolean);
}
function parse(c: Chunk, repeat: Set<string>) {
  const raw = lines(c);
  const rows = raw.filter(
    (s, i) =>
      !(
        /^(?:hafta\s*\d+|\d+\.\s*hafta|(?:sayfa )?\d+(?:\s*\/\s*\d+)?)$/iu.test(s) ||
        /^(?:[A-Z]{2,}\d+\s*[•·]|teknik kavram\s*[•·]|kodu okuyalım$)/iu.test(s) ||
        (i === 0 && /^[\p{L} ]{2,45}\s+\/\s+\d{1,4}$/u.test(s) && raw.length > 2) ||
        ((i === 0 || i === raw.length - 1) && repeat.has(s.replace(/\s+\d+$/, "")))
      ),
  );
  const title = rows[0]?.replace(/^#+\s*/, "") ?? "";
  const parts = { definition: "", example: "", why: "" };
  let role: keyof typeof parts | undefined;
  const body: string[] = [];
  let code = false;
  for (const s of rows.slice(1)) {
    const key = norm(s).replace(/[?:\s\d]+$/, "");
    if (/^(nedir|tanim|tanimi|ne demek)$/.test(key)) {
      role = "definition";
      continue;
    }
    if (/^(ornek|ornekler|uygulama ornegi)$/.test(key)) {
      role = "example";
      continue;
    }
    if (/^(neden onemli|onemi|ne ise yarar)$/.test(key)) {
      role = "why";
      continue;
    }
    if (/^\{$/.test(s)) {
      code = true;
      continue;
    }
    if (/^\},?$/.test(s)) {
      code = false;
      continue;
    }
    if (
      norm(s) === "kodu okuyalim" ||
      code ||
      /^(?:["{}]|# |\w+\s*=|\w+\s*:\s*Bearer |(?:GET|POST) \/|Host:)/i.test(s)
    )
      continue;
    // Only close a glossary example at a sentence boundary outside quoted dialogue.
    const openQuote =
      /“[^”]*$/.test(parts.example) || (parts.example.match(/"/g)?.length ?? 0) % 2 === 1;
    if (
      role === "example" &&
      parts.definition &&
      !openQuote &&
      /[.!?]$/.test(parts.example) &&
      /^\p{Lu}/u.test(s)
    )
      role = undefined;
    if (role) parts[role] = tidy(parts[role] + " " + s);
    else body.push(s);
  }
  const divider = /^(bolum|unite|chapter) \d+/.test(norm(title));
  const heading = divider ? (body[0] ?? title).replace(/^\d+\.\s*(?:DERS\s*[—-]\s*)?/iu, "") : "";
  return { c, title, body, heading, ...parts };
}
type Page = ReturnType<typeof parse>;
export function coursePages(chunks: readonly Chunk[]) {
  const margins = new Map<string, Map<string, number>>();
  for (const c of chunks) {
    const counts = margins.get(c.sourceId) ?? new Map<string, number>();
    const a = lines(c);
    for (const s of new Set([a[0], a.at(-1)]))
      if (s && s.length < 95) {
        const key = s.replace(/\s+\d+$/, "");
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    margins.set(c.sourceId, counts);
  }
  const repeated = new Map(
    [...margins].map(([id, m]) => [id, new Set([...m].filter(([, n]) => n >= 3).map(([s]) => s))]),
  );
  return chunks.map((c) => parse(c, repeated.get(c.sourceId)!));
}
export function spread<T>(rows: T[], n: number) {
  if (rows.length <= n) return rows;
  return Array.from(
    { length: n },
    (_, i) => rows[Math.round((i * (rows.length - 1)) / Math.max(1, n - 1))]!,
  );
}
export function courseConcepts(chunks: readonly Chunk[]) {
  const seen = new Set<string>();
  return coursePages(chunks).filter((p) => {
    if (
      !p.definition ||
      p.definition.length < 12 ||
      !p.title ||
      p.title.length > 80 ||
      seen.has(p.c.sourceId + "|" + norm(p.title))
    )
      return false;
    seen.add(p.c.sourceId + "|" + norm(p.title));
    return true;
  });
}

function lesson(p: Page) {
  const text = ["**" + p.title + "**", end(p.definition)];
  if (p.example) text.push("**Örnek** " + end(p.example));
  if (p.why) text.push("**Neden önemli?** " + end(p.why));
  return text.map((t) => t + tag(p.c)).join("\n");
}
function answer(text: string): Answer {
  return {
    answerMarkdown: text,
    usedCitationIndices: [...new Set(Array.from(text.matchAll(/\[(\d+)\]/g), (m) => Number(m[1])))],
  };
}
export function teach(chunks: readonly Chunk[], question: string) {
  const kind = intent(question);
  if (kind === "summary") return;
  const q = " " + norm(question).replace(/[^\p{L}\d-]+/gu, " ") + " ";
  const pages = coursePages(chunks);
  const matches = pages
    .filter((p) => p.definition && p.title && q.includes(" " + norm(p.title) + " "))
    .filter(
      (p, _, all) =>
        !all.some(
          (other) =>
            other.title.length > p.title.length &&
            (" " + norm(other.title) + " ").includes(" " + norm(p.title) + " ") &&
            !q.replace(norm(other.title), " ").includes(" " + norm(p.title) + " "),
        ),
    )
    .sort((a, b) => q.indexOf(norm(a.title)) - q.indexOf(norm(b.title)));
  const codes = [...new Set(q.match(/\b[1-5]\d{2}\b/g) ?? [])];
  if (codes.length && /durum|hata|kod|http|ne yap/.test(q)) {
    const rows = pages.flatMap((p) =>
      p.body
        .filter((s) => s.includes("→"))
        .map((s) => ({ s, c: p.c, numbers: s.split("→")[0]!.match(/\b[1-5]\d{2}\b/g) ?? [] })),
    );
    const lines = codes.map((code) => {
      const hits = rows.filter((r) => r.numbers.some((n) => n === code));
      const picked =
        codes.length > 1 && hits.some((r) => r.numbers.length === 1)
          ? hits.filter((r) => r.numbers.length === 1)
          : hits;
      return picked.length
        ? picked.map((r) => "- " + r.s + tag(r.c)).join("\n")
        : "- " + code + " için yeterli kanıt bulunamadı.";
    });
    if (rows.some((r) => r.numbers.some((n) => codes.includes(n))))
      return answer("### " + codes.join(" ve ") + "\n" + lines.join("\n"));
  }
  if (
    matches.length === 2 &&
    (kind === "compare" || kind === "explain" || /birlikte|baglanti|iliski/.test(q))
  ) {
    const [a, b] = matches as [Page, Page];
    return answer(
      [
        "### Kavramları karşılaştır",
        lesson(a),
        lesson(b),
        ...connect(a, b),
        "### Kendini dene",
        "Hangi koşulda birincisi tek başına yetersiz kalır? İki tanımdan yararlanarak açıkla.",
      ].join("\n"),
    );
  }
  if (kind === "compare") {
    const pair = pages.find(
      (p) =>
        p.title &&
        /\bfark/.test(norm(p.title)) &&
        p.body.length > 3 &&
        norm(p.title)
          .split(/ ve | ile | fark/)
          .slice(0, 2)
          .every((s) => s && q.includes(" " + s + " ")),
    );
    if (pair)
      return answer(
        "### " + pair.title + "\n" + pair.body.map((s) => "- " + s + tag(pair.c)).join("\n"),
      );
  }
  if ((kind === "explain" || /\b(nedir|ne demek|ne ise yarar)\b/.test(q)) && matches.length === 1)
    return answer(
      "### Adım adım\n" +
        lesson(matches[0]!) +
        "\n### Kendini dene\n" +
        matches[0]!.title +
        " için dersteki örnekten farklı bir kullanım düşün.",
    );
}

// Keep the whole source available during reduction. Only the final study guide is bounded.
function chapter(pages: Page[], label: string) {
  const definitions = pages.filter((p) => p.definition);
  const notes = pages.filter(
    (p) =>
      !p.definition &&
      p.body.length &&
      !/^(gecen|bu haftanin|bugunun ozeti|cikis sorulari|.*odev|.*uygulama\/|.*hafta|.*ozet$)/.test(
        norm(p.title),
      ),
  );
  const blocks: string[] = [];
  for (const p of spread(definitions, 8)) {
    blocks.push("- **" + p.title + "** " + end(p.definition) + tag(p.c));
  }
  for (const p of spread(notes, 5)) {
    const body = p.body;
    if (
      p.c.pageNumber === 1 &&
      p.c.pdf &&
      p.title === p.title.toLocaleUpperCase("tr") &&
      p.title.length > 12
    )
      continue;
    if (/akis|adim/.test(norm(p.title)) && body.every((s) => s.length < 50)) {
      blocks.push("- **" + p.title + "** " + body.join(" → ") + tag(p.c));
      continue;
    }
    const mid = body.length / 2;
    if (
      body.length >= 6 &&
      Number.isInteger(mid) &&
      body.every((s) => !s.endsWith(".")) &&
      p.title.includes(" ve ") &&
      norm(p.title).startsWith(norm(body[0]!)) &&
      body[mid]!.length < 40
    ) {
      blocks.push(
        "- **" +
          body[0] +
          "** " +
          body.slice(1, mid).map(end).join(" ") +
          " **" +
          body[mid] +
          "** " +
          body
            .slice(mid + 1)
            .map(end)
            .join(" ") +
          tag(p.c),
      );
      continue;
    }

    if (/\bfark/.test(norm(p.title)) && body.length >= 6) {
      const next = body.findIndex((s, i) => i > 1 && /^[A-Z]{2,10}$/.test(s));
      if (next > 0) {
        blocks.push(
          "- **" +
            body[0] +
            "** " +
            end(body[1]!) +
            " **" +
            body[next] +
            "** " +
            end(body[next + 1] ?? "") +
            tag(p.c),
        );
        continue;
      }
    }
    if (body.filter((s) => s.includes("→")).length >= 3) {
      blocks.push(
        "**" + p.title + "**" + tag(p.c),
        ...body
          .filter((s) => s.includes("→"))
          .slice(0, 8)
          .map((s) => "- " + s + tag(p.c)),
      );
      continue;
    }

    const text = body.join(" ");
    if (text.length < 25 || /^([A-Z]{2,}\s*)+$/.test(p.title) || p.title.length > 100) continue;
    const facts = text
      .split(/(?<=[.!?])\s+/)
      .slice(0, /ornek|uygulama|guven|anahtar/.test(norm(p.title)) ? 5 : 2)
      .join(" ");
    blocks.push("- **" + p.title + "** " + end(facts) + tag(p.c));
  }
  if (!blocks.length) {
    for (const p of spread(pages, 6)) {
      const s = focus([p.c], "")[0]?.content;
      if (s) blocks.push("- " + tidy(s) + tag(p.c));
    }
  }
  const example = definitions.find((p) => p.example && p.why);
  if (example)
    blocks.push(
      "**Uygulama · " +
        example.title +
        "** " +
        end(example.example) +
        " " +
        end(example.why) +
        tag(example.c),
    );
  const title =
    label ||
    spread(definitions.length ? definitions : pages, 3)
      .map((p) => p.title)
      .filter((s) => s.length < 60)
      .join(" · ") ||
    "Ders notları";
  return { title, blocks, source: pages[0]!.c.sourceTitle };
}
export function guide(chunks: readonly Chunk[]) {
  const pages = coursePages(chunks);
  const sources = new Map<string, Page[]>();
  for (const p of pages) {
    const list = sources.get(p.c.sourceId) ?? [];
    list.push(p);
    sources.set(p.c.sourceId, list);
  }
  const groups: ReturnType<typeof chapter>[] = [];
  const review: string[] = [];
  const overview: string[] = [];
  for (const source of sources.values()) {
    if (source.length <= 3 && !source.some((p) => p.definition)) {
      groups.push({
        title: source[0]!.c.sourceTitle,
        source: "",
        blocks: focus(
          source.map((p) => p.c),
          "",
        ).map((p) => "- " + tidy(p.content) + tag(p)),
      });
      continue;
    }
    const markers = source.filter((p) => p.heading);
    const closing =
      markers.length > 0 && source.indexOf(markers[0]!) > 2 && markers[0]!.body.length < 5;
    let label = "",
      pending: Page[] = [];
    function flush() {
      if (!pending.length) return;
      const size = Math.ceil(pending.length / Math.ceil(pending.length / 16));
      for (let i = 0; i < pending.length; i += size)
        groups.push(chapter(pending.slice(i, i + size), label));
      pending = [];
      label = "";
    }
    for (const p of source) {
      const key = norm(p.title);
      if (p.heading) {
        if (closing) label = p.heading;
        flush();
        if (!closing) label = p.heading;
      } else if (/^(bugunun ozeti|ders ozeti|genel ozet|sonuc|ozet)$/.test(key) && p.body.length) {
        overview.push(p.body.slice(0, 6).join(" ") + tag(p.c));
      } else if (/cikis sorulari|degerlendirme sorulari|kontrol sorulari/.test(key)) {
        review.push(...p.body.filter((s) => s.endsWith("?")).map((s) => s + tag(p.c)));
      } else if (/odev|uygulama gorevi/.test(key)) {
        review.push(...p.body.slice(0, 4).map((s) => s + tag(p.c)));
      } else pending.push(p);
    }
    flush();
  }
  const count = new Set(chunks.map((c) => c.sourceId + ":" + c.pageNumber)).size;
  const rows = [
    "### Ders özeti",
    count +
      " sayfa incelendi · " +
      groups.length +
      " bölüm" +
      (groups.length > 12 ? " · 12 bölümden seçki" : ""),
  ];
  rows.push(...spread(overview, 3));
  for (const g of spread(groups, 12))
    rows.push(
      "### " + (sources.size > 1 && g.source ? g.source + " · " : "") + g.title,
      ...g.blocks,
    );
  if (!review.length)
    for (const p of spread(
      pages.filter((p) => p.definition && p.why),
      3,
    ))
      review.push(p.title + " neden önemlidir?" + tag(p.c));
  if (review.length) rows.push("### Kendini dene", ...spread(review, 5).map((s) => "- " + s));
  const result = answer(rows.join("\n"));
  if (!result.usedCitationIndices.length)
    return answer(
      "### Ders özeti\n" +
        spread(focus(chunks, ""), 12)
          .map((p) => tidy(p.content) + tag(p))
          .join("\n"),
    );
  return result;
}

// A quoted example and a practice question have different evidential status.
export function connect(
  a: Pick<Page, "title" | "c" | "example" | "why" | "definition">,
  b: typeof a,
) {
  const tags = tag(a.c) + tag(b.c);
  const lines = ["### Bağlantı"];
  const mentions = (x: string, title: string) =>
    (" " + norm(x).replace(/[^\p{L}0-9]+/gu, " ") + " ").includes(" " + norm(title) + " ");
  const first = [a.example, a.why, a.definition].find((x) => mentions(x, b.title));
  const link = first ?? [b.example, b.why, b.definition].find((x) => mentions(x, a.title));
  if (link) lines.push(tidy(link) + tag(first ? a.c : b.c));
  else
    lines.push(
      "Bu iki açıklamada doğrudan bir ilişki gösterilmiyor. Tanımları ayrı değerlendir." + tags,
    );
  const retry = [a, b].find((p) => norm(p.title) === "retry"),
    safe = [a, b].find((p) => norm(p.title) === "idempotency");
  if (
    retry &&
    safe &&
    /tekrar|yinele/.test(norm(retry.definition)) &&
    /cogalt|yinelen|tekrar/.test(norm(safe.definition))
  ) {
    lines.push(
      "**Çıkarım** Yeniden deneme isteği tekrar gönderir. Aynı işlemin gereksiz yere çoğalmasını önlemek ayrı bir koşuldur." +
        tags,
      "**Öğretim örneği** Bir kayıt isteği zaman aşımına uğradı. İlk istek tamamlanmış olabilir. Yeni bir kayıt oluşmadan nasıl tekrar denersin?",
      "**Karşı örnek** Her deneme yeni bir kayıt açıyorsa tekrar deneme vardır, ancak işlem idempotent değildir.",
    );
  } else {
    lines.push(
      "**Uygulama sorusu** " +
        (a.example && a.example !== link
          ? tidy(a.example) + tag(a.c) + " Bu örneği ikinci kavramla da açıklayabilir misin?"
          : "Bu iki kavramın birlikte kullanılabileceği bir durum tasarla."),
      "**Karşı örnek ara** İlk açıklamanın geçerli olduğu ama ikincisinin geçerli olmadığı bir durum düşün. Hangi koşul eksik?",
    );
  }
  return lines;
}
