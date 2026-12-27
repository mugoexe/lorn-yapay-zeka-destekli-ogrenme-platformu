import { readingNotes, sampleNotes, type Note } from "./reading";
import { courseConcepts, coursePages } from "./course";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import type { StudioAudioOverviewOutput, StudioMindMapOutput } from "./schemas/studio";

type Concept = ReturnType<typeof courseConcepts>[number];
const normalize = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i");
const tokens = (s: string) => normalize(s).match(/[\p{L}\d]+/gu) ?? [];
function mentions(text: string, title: string) {
  const words = tokens(title);
  return (
    words.length > 0 && (" " + tokens(text).join(" ") + " ").includes(" " + words.join(" ") + " ")
  );
}
export function exampleFor(p: Note) {
  const s = p.example.trim();
  return !s ||
    /^(biçiminde|gibi|şeklinde)|application\//iu.test(s) ||
    /[<>{}]|https?:|\bBearer\s|^\//i.test(s)
    ? ""
    : s;
}
export function relations(pages: Concept[]) {
  const links: {
    from: Concept;
    to: Concept;
    evidence: string;
    kind: "Tanım" | "Örnek" | "Gerekçe";
  }[] = [];
  for (const from of pages) {
    const fields = [
      ["Tanım", from.definition],
      ["Örnek", exampleFor(from)],
      ["Gerekçe", from.why],
    ] as const;
    for (const to of pages) {
      if (from === to || from.c.sourceId !== to.c.sourceId || mentions(from.title, to.title))
        continue;
      const hit = fields.find(([, text]) => mentions(text, to.title));
      if (hit) links.push({ from, to, kind: hit[0], evidence: hit[1] });
    }
  }
  return links;
}
const ref = (p: Note) => p.c.sourceTitle.slice(0, 117) + " · s." + p.c.pageNumber;

export function conceptMap(
  chunks: readonly Chunk[],
  root: string,
  collect?: (p: Note) => void,
): StudioMindMapOutput | undefined {
  const structured = courseConcepts(chunks);
  const all = readingNotes(chunks, structured);
  if (all.length < 2) return;
  const chosen = sampleNotes(all, 40);
  chosen.forEach((p) => collect?.(p));
  const links = relations(structured.filter((p) => chosen.includes(p)));
  const branches: StudioMindMapOutput["branches"] = [];
  const count = Math.max(2, Math.ceil(chosen.length / 5));
  for (let i = 0; i < count; i++) {
    const group = chosen.slice(
      Math.floor((i * chosen.length) / count),
      Math.floor(((i + 1) * chosen.length) / count),
    );
    const label = [...new Set([group[0]!.title, group.at(-1)!.title])].join(" · ");
    branches.push({
      id: "group-" + i,
      label: label.slice(0, 90),
      children: group.map((p) => p.title + " · s." + p.c.pageNumber),
    });
  }
  return {
    rootTopic: root.slice(0, 95),
    branches,
    links: links.slice(0, 48).map((l) => ({
      from: l.from.title,
      to: l.to.title,
      kind: l.kind,
      evidence: l.evidence.slice(0, 600),
      sourceRef: ref(l.from),
    })),
  };
}
const finish = (s: string) => (s && !/[.!?]$/.test(s) ? s + "." : s);
export function podcastScript(
  chunks: readonly Chunk[],
  title: string,
  collect?: (p: Note) => void,
): StudioAudioOverviewOutput | undefined {
  const concepts = courseConcepts(chunks);
  const notes = readingNotes(chunks, concepts);
  if (notes.length < 2) return;
  const pages = new Set(concepts.map((p) => p.c.chunkId));
  const items = sampleNotes(
    notes,
    notes.length === concepts.length && new Set(notes.map((n) => n.c.sourceId)).size === 1
      ? 22
      : 11,
  );
  const turns: StudioAudioOverviewOutput["turns"] = [];
  function exchange(question: string, reply: string, sourceRef: string) {
    turns.push(
      { speaker: "OGRENCI", text: question, sourceRef },
      { speaker: "ANLATICI", text: reply, sourceRef },
    );
  }
  const prompts = [
    (a: string, b: string) =>
      "Önce iki terimi netleştirelim. " + a + " ne demek? Peki ya " + b + "?",
    (a: string, b: string) => a + " ve " + b + " arasındaki ayrımı nasıl hatırlayabilirim?",
    (a: string, b: string) =>
      "Peki, sırada " + a + " ve " + b + " var. Aralarında nasıl bir ayrım var?",
    (a: string, b: string) => "Şimdi " + a + " ile " + b + " kavramlarını ayıralım mı?",
    (a: string, b: string) => a + " neyi ifade ediyor? " + b + " burada ne işe yarıyor?",
    (a: string, b: string) =>
      "Biraz daha açalım mı? " + a + " ve " + b + " denince ne anlamalıyım?",
    (a: string, b: string) =>
      "Biraz da " + a + " ve " + b + " hakkında konuşalım. Neden önemli bunlar?",
    (a: string, b: string) => "Uygulamada " + a + " ile " + b + " nasıl karşımıza çıkar?",
    (a: string, b: string) =>
      "Şimdi de " + a + " ve " + b + " kavramları var. Bunları nasıl kullanırım?",
    (a: string, b: string) => a + " ve " + b + " için aklımda ne kalmalı?",
    (a: string, b: string) =>
      "Son iki kavramı da bağlayalım. " + a + " ve " + b + " ne anlama geliyor?",
    (a: string, b: string) =>
      "Bitirirken " + a + " ile " + b + " konusunu bir örnekle toparlayabilir miyiz?",
  ];
  for (let i = 0; i < items.length;) {
    const a = items[i++]!;
    collect?.(a);
    if (!pages.has(a.c.chunkId)) {
      const key = a.definition.split(/[:,;]/)[0]!;
      const topic =
        key.length < 42 && !/^(?:İlk olarak|Ozellik|Özellik|Amaç)$/iu.test(key) ? key : "";
      const lead = a.definition.split(/\s+/).slice(0, 4).join(" ");
      const review = [
        "“" + lead + "…” diye başlayan cümleyi nasıl tamamlarsın?",
        "Burayı hızlı geçtik. “" + lead + "…” diye başlayan kısmı tekrar eder misin?",
        "Bir hatırlama sorusu sorayım. “" + lead + "…” Nasıl devam ediyor?",
      ];
      const prompts = [
        "Notlarımda “%” ifadesinin altını çizdim. Buradaki fikir ne?",
        "Peki, “%” ifadesini nasıl yorumlamalıyım?",
        "Bir de “%” geçiyor. O kısmı açar mısın?",
        "“%” deyince aklımda ne kalmalı?",
        "Şu kısmı kaçırdım. “%” hangi bağlamda geçiyor?",
      ];
      const q =
        a.question && !turns.some((t) => t.text === a.question)
          ? a.question
          : topic
            ? prompts[(turns.length / 2) % prompts.length]!.replace("%", topic)
            : review[(turns.length / 2) % review.length]!;
      exchange(
        turns.some((t) => t.text === q) ? "Sayfa " + a.c.pageNumber + ". " + q : q,
        [a.definition, a.why].filter(Boolean).join(" "),
        ref(a),
      );
      continue;
    }
    const b = items[i] && pages.has(items[i]!.c.chunkId) ? items[i] : undefined;
    const roomForSingle = items.length - i <= 2 * (11 - turns.length / 2);
    const together =
      b &&
      a.c.sourceId === b.c.sourceId &&
      a.definition.length + b.definition.length < 320 &&
      (!roomForSingle || b.c.pageNumber - a.c.pageNumber < 4);
    if (together) {
      i++;
      collect?.(b);
    }
    const cue = exampleFor(a);
    const q =
      together &&
      cue.length > 15 &&
      cue.length < 110 &&
      !/[→=()_]/.test(cue) &&
      turns.length % 6 === 2
        ? "Aklımda bir örnek var. “" +
          cue +
          "” Bu örneği " +
          a.title +
          " ile nasıl ilişkilendiririz? Peki " +
          b.title +
          " ne demek?"
        : together
          ? prompts[turns.length / 2]!(a.title, b.title)
          : i === items.length
            ? "Kapatmadan önce, " + a.title + " neden önemli?"
            : a.title + " ne demek? Bunu nasıl kullanırım?";
    const sentence = (p: Note) => {
      const alias = p.c.content.match(/teknik kavram\s*[•·]\s*([^\n]+)/iu)?.[1]?.trim();
      const name =
        alias && /[çğıöşüİÇĞÖŞÜ]/u.test(alias) && alias.length < 40
          ? p.title + ", yani " + alias.toLocaleLowerCase("tr")
          : p.title;
      const def = p.definition.replace(/^([A-ZÇĞİÖŞÜ])(?=[a-zçğıöşü])/u, (s) =>
        s.toLocaleLowerCase("tr"),
      );
      return name + ", " + finish(def);
    };
    let reply = sentence(a);

    const firstExample = cue && q.includes(cue) ? "" : cue;
    const example =
      together && !/→/.test(firstExample) ? exampleFor(b) || firstExample : firstExample;
    const reason = together ? b.why : a.why;
    const extra = example
      ? " " +
        (/(?:mesi|ması|mek|mak)\.?$/.test(example)
          ? example.replace(/\.$/, "") + " buna bir örnek."
          : "Örneğin, " + finish(example))
      : "";
    const second = together ? " " + sentence(b) : "";
    const keepExtra = reply.length + extra.length + second.length <= 595 ? extra : "";
    reply += example === firstExample ? keepExtra + second : second + keepExtra;
    if (reason && reply.length + reason.length < 565) reply += " " + finish(reason);
    exchange(q, reply.slice(0, 600), ref(a) + (together ? ", " + b.c.pageNumber : ""));
    if (turns.length === 24) break;
  }
  const recap = coursePages(chunks).find(
    (p) => /^(bugünün özeti|ders özeti|genel özet|özet)$/iu.test(p.title) && p.body.length,
  );
  if (
    recap &&
    !items.some((p) => p.c.chunkId === recap.c.chunkId) &&
    recap.body.join(" ").length >= 3 &&
    turns.length < 24
  ) {
    collect?.({ ...recap, definition: recap.body.join(" ") });
    exchange(
      "Dersi bitirmeden ana noktaları bir kez daha hatırlayabilir miyiz?",
      recap.body.join(" ").slice(0, 600),
      ref(recap),
    );
  }
  return {
    title: title.slice(0, 80) + " · Ders sohbeti",
    estimatedMinutes: Math.min(
      30,
      Math.max(
        1,
        Math.ceil(
          turns
            .map((t) => t.text)
            .join(" ")
            .split(/\s+/).length / 135,
        ),
      ),
    ),
    turns,
  };
}
