import { readingNotes, terms, sampleNotes } from "./reading";
import { connect, coursePages, courseConcepts, guide, spread } from "./course";
import { focus, type Answer } from "./evidence";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { exampleFor, relations } from "./study-material";
export type Style = "short" | "detailed" | "academic" | "exam" | "linked";
export function requestedStyle(q: string, defaultStyle: Style = "detailed"): Style {
  const text = q.toLocaleLowerCase("tr");
  if (/bağlantılı ders|kaynakları birleştir/.test(text)) return "linked";
  if (/sınav|sinav|vize|final/.test(text)) return "exam";
  if (/akademik|bilimsel/.test(text)) return "academic";
  if (/kısa|kisa|özetle geç|tek paragraf/.test(text)) return "short";
  if (/detaylı|ayrıntılı|uzun/.test(text)) return "detailed";
  return defaultStyle;
}
export function studySummary(chunks: readonly Chunk[], style: Style): Answer {
  if (style === "linked") return linkedLesson(chunks);
  if (style === "detailed") return guide(chunks);
  const rows: string[] = [];
  const used = new Set<number>();
  const cite = (c: Chunk) => {
    used.add(c.refIndex);
    return " [" + c.refIndex + "]";
  };
  const pages = coursePages(chunks);
  const concepts = courseConcepts(chunks);
  const fallback = focus(chunks, "").filter((p) => p.best);
  const shared = readingNotes(chunks, concepts);
  const facts =
    shared.length >= 2
      ? shared.map((p) => ({ c: p.c, text: p.definition, title: p.title, why: p.why }))
      : fallback.map((p) => ({
          c: p,
          text: p.best.replace(/\[(\d+)\]/g, "($1)"),
          title: p.section || p.sourceTitle,
          why: "",
        }));
  function choose(count: number) {
    return shared.length >= 2
      ? sampleNotes(shared, count).map((p) => ({ ...p, text: p.definition }))
      : spread(facts, count);
  }
  if (style === "short") {
    rows.push("### Kısa özet");
    const recaps = pages.filter(
      (p) => /^(bugünün özeti|ders özeti|genel özet|özet)$/iu.test(p.title) && p.body.length,
    );
    if (recaps.length && new Set(chunks.map((c) => c.sourceId)).size === 1) {
      const r = recaps.at(-1)!;
      for (const text of r.body.slice(0, 6)) rows.push("- " + text + cite(r.c));
    } else
      for (const p of choose(
        Math.max(5, Math.min(10, new Set(chunks.map((c) => c.sourceId)).size)),
      ))
        rows.push("- **" + p.title + "** " + p.text + cite(p.c));
  } else if (style === "exam") {
    rows.push(
      "### Sınava hazırlık",
      "Cevap anahtarına bakmadan önce her soruyu kendi cümlelerinle yanıtla.",
    );
    const selected = choose(10);
    const answers: string[] = [];
    for (const [i, p] of selected.entries()) {
      const concept = concepts.find((c) => c.c.chunkId === p.c.chunkId);
      const example = concept ? exampleFor(concept) : "";
      let prompt = p.text.replace(/[\p{L}\d-]{5,}/u, "_____");
      let solution = p.text;
      if (p.why) {
        if (i % 3 === 0) {
          prompt = "Hangi kavram anlatılıyor? " + p.text;
          solution = p.why;
        } else if (i % 3 === 1) {
          prompt = p.title + " neden önemli?";
          solution = p.why;
        } else if (example) {
          prompt = "Bu örnek hangi kavramla ilgilidir? " + example;
        } else {
          prompt = p.title + " kavramını tanımla.";
        }
      }
      rows.push(
        "**" +
          (i + 1) +
          ".** " +
          (prompt === p.text ? "Bu ifade hangi kaynakta geçiyor? " + p.text : prompt),
      );
      answers.push("**" + (i + 1) + ". " + p.title + "** " + solution + cite(p.c));
    }
    rows.push("### Cevap anahtarı", ...answers);
    const review = pages.flatMap((p) =>
      p.body
        .filter((s) => s.endsWith("?") && /sorular|değerlendirme/i.test(p.title))
        .map((s) => ({ s, c: p.c })),
    );
    if (review.length)
      rows.push(
        "### Dersten çıkış soruları",
        ...spread(review, 4).map((p) => "- " + p.s + cite(p.c)),
      );
  } else {
    rows.push("### Akademik özet", "### Kapsam ve temel savlar");
    const notes = shared;
    const selected = sampleNotes(notes, 18);
    const structured = new Set(concepts.map((p) => p.c.chunkId));
    const describe = (p: (typeof notes)[number]) =>
      (structured.has(p.c.chunkId) ? "**" + p.title + "** — " : "") + p.definition + cite(p.c);
    for (const p of sampleNotes(
      selected.length ? selected : facts.map((f) => ({ ...f, definition: f.text, example: "" })),
      3,
    ))
      rows.push(describe(p));
    const links = spread(relations(spread(concepts, 50)), 5);
    const pairs = links.map(
      (l) =>
        "**" +
        l.from.title +
        " → " +
        l.to.title +
        "**\n" +
        l.evidence +
        cite(l.from.c) +
        " " +
        l.to.definition +
        cite(l.to.c),
    );
    const taken = new Set<number>();
    const plain = selected.filter((p) => !structured.has(p.c.chunkId));
    const matches = plain.flatMap((a, i) =>
      plain.slice(i + 1).map((b) => ({
        a,
        b,
        common: terms(a.definition).filter((w) => terms(b.definition).includes(w)),
      })),
    );
    for (const { a, b, common } of matches.sort((a, b) => b.common.length - a.common.length)) {
      if (!common.length || taken.has(a.c.refIndex) || taken.has(b.c.refIndex) || pairs.length >= 7)
        continue;
      taken.add(a.c.refIndex);
      taken.add(b.c.refIndex);
      pairs.push(
        "**Ortak ifade · " +
          common.slice(0, 2).join(", ") +
          "**\n" +
          describe(a) +
          " " +
          describe(b),
      );
    }
    if (pairs.length) rows.push("### Kavramlar arasındaki ilişkiler", ...pairs);
    const rest = selected.filter((p) => !used.has(p.c.refIndex));
    if (rest.length) rows.push("### Tamamlayıcı bulgular", ...rest.map(describe));
    const applied = spread(
      selected.filter((p) => p.why || exampleFor(p)),
      6,
    );
    if (applied.length)
      rows.push(
        "### Uygulama ve yorum",
        ...applied.map(
          (p) =>
            [structured.has(p.c.chunkId) ? "**" + p.title + "**" : "", exampleFor(p), p.why]
              .filter(Boolean)
              .join(" ") + cite(p.c),
        ),
      );
    rows.push(
      "### Eleştirel okuma",
      links.length
        ? "**" +
            links[0]!.from.title +
            "** açıklamasında **" +
            links[0]!.to.title +
            "** hangi rolü oynuyor? Tanımla örneği karşılaştırın." +
            cite(links[0]!.from.c) +
            cite(links[0]!.to.c)
        : "Hangi ifadeler bir tanım, hangileri ölçüm veya gözlem gerektiriyor?",
      "Bu özet seçili metinlerle sınırlı. Ortak terimler tek başına neden sonuç ilişkisi göstermez. Sayısal sonuçları ve şekilleri özgün sayfadan kontrol edin.",
    );
    rows.push(
      "### Kullanılan kaynaklar",
      ...[...new Set(chunks.filter((c) => used.has(c.refIndex)).map((c) => c.sourceTitle))].map(
        (s) => "- " + s,
      ),
    );
  }
  return { answerMarkdown: rows.join("\n"), usedCitationIndices: [...used] };
}

const weakLink = new Set(
  "öğrenci öğrenciler hakkında bilgi olduğunu belirten belirtir basit başka biçimde verilir yapan daha özellikle sırasında bütün alan arasında arasındaki birlikte sonrasında olarak içinde kadar kendi yapılır bulunan önemli üzerinden gelen burada sağlar yapılması olması bunlar genel verilen olabilir genellikle sadece böylece belirli seçilen çalışma oluşur nedenle ders hafta ifade edilir kullanılabilir".split(
    " ",
  ),
);
function linkedLesson(chunks: readonly Chunk[]): Answer {
  const notes = readingNotes(chunks).sort(
    (a, b) =>
      a.c.sourceTitle.localeCompare(b.c.sourceTitle, "tr") ||
      a.c.pageNumber - b.c.pageNumber ||
      a.c.chunkId.localeCompare(b.c.chunkId),
  );
  if (!notes.length) return guide(chunks);
  const used = new Set<number>();
  const cite = (n: (typeof notes)[number]) => {
    used.add(n.c.refIndex);
    return " [" + n.c.refIndex + "]";
  };
  const clean = (s: string) =>
    s
      .replace(/\[(\d+)\]/g, "($1)")
      .replace(/\s+/g, " ")
      .trim();
  const rows = ["### Bağlantılı ders", "### Kaynakların anlattıkları"];
  const subset = sampleNotes(notes, Math.min(notes.length, 24));
  for (const n of subset)
    rows.push(
      "- **" +
        clean(n.c.sourceTitle) +
        "** · " +
        (n.score === undefined ? clean(n.title) + " — " : "") +
        clean(n.definition) +
        cite(n),
    );
  const candidates = sampleNotes(notes, Math.min(notes.length, 120));
  const key = (s: string) =>
    s
      .toLocaleLowerCase("tr")
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim();
  const meaningful = (s: string) =>
    !/(?: · |^ilk olarak$|^daha sonra$|^örnek$|^tanım$|^sonuç$|^genel bilgiler$)/iu.test(s) &&
    s.length >= 2;
  const concept = (title: string) => key(title.replace(/\s*\([^()]+\)\s*$/, ""));
  // Do not attribute terms from a different example to the visible definition.
  const features = candidates.map(
    (n) => new Set(terms(n.definition).filter((t) => !weakLink.has(t))),
  );
  const pairs = candidates
    .flatMap((a, i) =>
      candidates.slice(i + 1).map((b, k) => {
        const across = a.c.sourceId !== b.c.sourceId;
        const same = concept(a.title) === concept(b.title);
        const named =
          meaningful(a.title) &&
          meaningful(b.title) &&
          ![a, b].some(
            (n) =>
              n.score !== undefined &&
              /^(?:öğrenci|belge|metin|bir|diğer|ilk|son|ders|örnekler)$/u.test(key(n.title)),
          );
        const common = [...features[i]!].filter((w) => features[i + k + 1]!.has(w));
        const occurrences =
          named && !same
            ? [a, b].reduce(
                (sum, n, j) =>
                  sum +
                  [n.definition, n.example, n.why].filter((text) =>
                    (" " + key(text) + " ").includes(" " + key(j ? a.title : b.title) + " "),
                  ).length,
                0,
              )
            : 0;
        const direct = occurrences > 0;
        const sharedConcept =
          across && same && named && a.score === undefined && b.score === undefined;
        const viable =
          (across || (!same && named)) &&
          (sharedConcept ||
            direct ||
            (common.length >= 2 && (!across || common.some((t) => t.length >= 5)))) &&
          (across || key(a.definition) !== key(b.definition));
        return {
          a,
          b,
          across,
          named,
          common,
          direct,
          sharedConcept,
          viable,
          score: Number(sharedConcept) * 50 + occurrences * 10 + Math.min(6, common.length),
        };
      }),
    )
    .filter((p) => p.viable)
    .sort((a, b) => b.score - a.score);
  const picked = new Set<string>(),
    represented = new Set<string>();
  const multiple = new Set(chunks.map((c) => c.sourceId)).size > 1;
  let compared = false;
  // Cover new sources first. Unrelated sources stay in the overview.
  const available = (p: (typeof pairs)[number]) =>
    !picked.has(p.a.c.chunkId) && !picked.has(p.b.c.chunkId);
  for (let i = 0; i < 4; i++) {
    const pair =
      pairs.find(
        (p) =>
          available(p) &&
          p.across &&
          (!represented.has(p.a.c.sourceId) || !represented.has(p.b.c.sourceId)),
      ) ??
      pairs.find((p) => available(p) && p.across) ??
      pairs.find(available);
    if (!pair) break;
    const { a, b, across, named, common, direct, sharedConcept } = pair;
    for (const n of [a, b]) {
      picked.add(n.c.chunkId);
      represented.add(n.c.sourceId);
    }
    if (across) compared = true;
    if (!across && multiple) rows.push("**Belge içi bağlantı · " + clean(a.c.sourceTitle) + "**");
    const heading = sharedConcept
      ? clean(a.title) + " · İki kaynaktaki tanım"
      : named
        ? clean(a.title) + " ↔ " + clean(b.title)
        : "Ortak konu · " + common.slice(0, 3).join(", ");
    rows.push("### " + heading);
    for (const n of [a, b])
      rows.push(
        (across
          ? "**" + clean(n.c.sourceTitle) + (n.c.pdf ? " · s. " + n.c.pageNumber : "") + "** — "
          : "") +
          clean(n.definition) +
          cite(n),
      );
    if (common.length)
      rows.push("**Ortak ifadeler** " + common.slice(0, 4).join(", ") + cite(a) + cite(b));
    if (sharedConcept) {
      const contrast = (n: typeof a, other: typeof b) =>
        terms(n.definition)
          .filter((w) => !weakLink.has(w) && !terms(other.definition).includes(w))
          .slice(0, 3);
      const left = contrast(a, b),
        right = contrast(b, a);
      if (left.length && right.length)
        rows.push(
          "**Tanımlarda ayrışan sözcükler** " +
            left.join(", ") +
            cite(a) +
            " ↔ " +
            right.join(", ") +
            cite(b),
        );
    }
    if (direct) rows.push(...connect(a, b));
    else if (sharedConcept)
      rows.push(
        "**Karşılaştırma sorusu** İki kaynak aynı kavramın hangi yönlerini açıklıyor? Her kaynaktan bir ifade seç.",
      );
    else
      rows.push(
        "**Karşılaştırma sorusu** Ortak ifadeler iki metinde aynı anlamda mı kullanılıyor? Yalnızca sözcük benzerliği bulundu.",
      );
  }
  if (!picked.size) rows.push("Karşılaştırma için yeterli ortak kavram bulunamadı.");
  const citedSources = new Set(chunks.filter((c) => used.has(c.refIndex)).map((c) => c.sourceId));
  const absent = [
    ...new Set(
      chunks.filter((c) => !citedSources.has(c.sourceId)).map((c) => clean(c.sourceTitle)),
    ),
  ];
  rows.push(
    "### Kanıt sınırı",
    new Set(chunks.map((c) => c.sourceId)).size === 1
      ? "Tek belge incelendi. Öğretim soruları, kaynaktan alınan ifadelerden ayrı gösterilir."
      : compared
        ? "Ortak sözcükler tek başına aynı sonucu veya neden-sonuç ilişkisini kanıtlamaz."
        : "Belgeler arasında doğrudan bağ doğrulanamadı. Her açıklamayı kendi kaynağında incele.",
  );
  if (absent.length) rows.push("Atıf verilemeyen belgeler · " + absent.join(", "));
  return { answerMarkdown: rows.join("\n"), usedCitationIndices: [...used] };
}
