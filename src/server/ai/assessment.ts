import type { StudioFlashcardDeckOutput as Deck } from "./schemas/studio";
import { sampleNotes, type Note, terms } from "./reading";
import { exampleFor } from "./study-material";

type Assessment = NonNullable<Deck["assessment"]>;
type Question = Assessment["questions"][number];
export type Options = Pick<Assessment, "difficulty" | "count">;
const lower = (s: string) => s.toLocaleLowerCase("tr");
const normalize = (s: string) =>
  lower(s)
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();

export function assessment(notes: Note[], options: Options) {
  // Prefer recurring content words from the same lesson to generic connective words.
  const excluded =
    /^(?:yukarı|aşağı|eğer|tanımdan|anlaşıl|yapıl|edil|oldu|deneyde|oluştu|bun[ua]|ancak|dolayı|diğer|şekilde|içinde|herhangi|göster|kullan|önce|sonra|üzerin|sadece|bazı|durum|çoğu|gerek|örne|zaman|çalışma|özellik|ozellik|yeterli|artık|sayesinde|birbir|bulun|ortaya)/;
  const keywords = (s: string) => terms(s).filter((w) => !excluded.test(w));
  const frequency = new Map<string, number>();
  const key = (n: Note, w: string) => n.c.sourceId + "|" + w.slice(0, 5);
  for (const n of notes)
    for (const w of keywords(n.definition)) {
      frequency.set(key(n, w), (frequency.get(key(n, w)) ?? 0) + 1);
    }
  const selected = sampleNotes(notes, options.count);
  const questions = selected.map((n, i): Question => {
    const hard = options.difficulty === "hard";
    const example = exampleFor(n);
    const named = (text: string, term: string) =>
      (" " + normalize(text) + " ").includes(" " + normalize(term) + " ");
    const ambiguous = notes.some((o) => o !== n && named(example, o.title));
    const exercise =
      i % 4 === 0 && options.difficulty !== "easy" && example.length >= 12 && !ambiguous;
    const reason = i % 4 === 3 && hard && n.why.length >= 16;
    const isProse = n.score !== undefined;
    let kind: Question["kind"] = reason ? "Yorum" : exercise ? "Uygulama" : "Kavram";
    let hint: string | undefined;
    let cue = reason ? n.why : exercise ? example : n.definition;
    if (!isProse) {
      const pattern = n.title.replace(/[.*+?^$()|[\]{}\\]/g, "\\$&");
      const exact = new RegExp("(?<![\\p{L}\\d])" + pattern + "(?![\\p{L}\\d])", "giu");
      cue = cue.replace(exact, "_____");
      if (exercise && !reason && options.difficulty === "medium") {
        hint = n.definition.replace(exact, "_____").slice(0, 500);
      }
    }
    let prompt =
      (reason
        ? "Hangi kavram bu gerekçeyle önem kazanır? "
        : exercise
          ? "Bu örnekte hangi kavram uygulanıyor? "
          : "Hangi kavram tanımlanıyor? ") + cue;
    let answer = n.title;
    const size = hard ? 4 : options.difficulty === "medium" ? 3 : 2;
    const focusWords = new Set(keywords(n.definition + " " + n.title));
    const proximity = (note: Note) =>
      Number(note.c.sourceId === n.c.sourceId) * 10 +
      keywords(note.definition + " " + note.title).filter((w) => focusWords.has(w)).length;
    const pool = [...notes.slice(i + 1), ...notes.slice(0, i + 1)]
      .filter((other) => other !== n && normalize(other.title) !== normalize(n.title))
      .map((item) => ({ item, score: proximity(item) }))
      .sort((a, b) => b.score - a.score)
      .map((row) => row.item);
    if (!pool.length) pool.push(...notes.filter((other) => other !== n));
    const choices = [answer],
      feedback = [n.definition];
    const labelled = isProse && n.definition.startsWith(n.title + ":");
    const purpose = isProse && n.question?.includes("deneyinde neyi");
    const compare = (i % 4 === 1 || (i % 10 === 8 && !exercise)) && n.definition.length <= 420;
    const error = i % 4 === 2 && n.definition.length <= 420;
    const other = pool.find(
      (o) =>
        normalize(o.title) !== normalize(n.title) &&
        o.definition.length <= 320 &&
        o.title.length + n.title.length <= 230 &&
        normalize(o.definition) !== normalize(n.definition),
    );
    // Only one definition in a pair belongs to the target. Keep evidence aligned with the card.
    if (compare && other) {
      kind = "Karşılaştırma";
      prompt =
        "“" +
        n.title +
        "” ile “" +
        other.title +
        "” kavramlarını karşılaştır. Hangi ifade ilk kavramı açıklar?";
      choices[0] = n.definition;
      hint = "İki kavramın işlevlerini ayrı ayrı tanımla. İlk tanımın hangi seçeneğe uyduğuna bak.";
    } else if (error && other) {
      kind = "Hata bulma";
      prompt =
        "Bir öğrenci “" +
        n.title +
        "” başlığının altına yanlışlıkla “" +
        other.title +
        "” tanımını yazdı. Notunu hangi ifadeyle düzeltmeli?";
      choices[0] = n.definition;
      hint = "Başlığı değiştirmeden notu düzelt. İlk kavramın neyi açıkladığını düşün.";
    } else if (labelled) {
      kind = hard ? "Yorum" : "Kavram";
      prompt =
        "Hangi terim bu ifadeyi karşılar? " +
        n.definition
          .slice(n.title.length + 1)
          .trim()
          .replace(
            new RegExp("\\b" + (n.title.match(/^[\p{L}]+/u)?.[0] ?? "XXXXX") + "\\b", "giu"),
            "_____",
          );
    } else if (purpose) {
      kind = "Uygulama";
      prompt = "Bir deney planlıyorsun. Şu amaç için hangi deneyi seçersin? " + n.definition;
    } else if (isProse) {
      const score = (w: string) =>
        Number(lower(n.title).includes(w)) * 2 +
        Math.min(5, frequency.get(key(n, w)) ?? 0) -
        Number(/(de|da|den|dan|ları|leri|lerin|ların)$/.test(w));
      const token = keywords(n.definition).sort((a, b) => score(b) - score(a))[0];
      if (token) {
        const parts = n.definition.split(/(\p{L}+)/u);
        answer = parts.find((s) => lower(s) === token) ?? token;
        const sentence = parts.map((s) => (lower(s) === token ? "_____" : s)).join("");
        kind = "Boşluk";
        prompt = "Kaynakta geçen ifadeyi hangi sözcük tamamlar? " + sentence;
        choices[0] = answer;
      }
    }
    for (const other of pool) {
      const byDefinition = kind === "Karşılaştırma" || kind === "Hata bulma";
      const candidate = byDefinition
        ? other.definition
        : kind === "Boşluk"
          ? keywords(other.definition)
              .filter((w) => w.length >= 4 && !lower(n.definition).includes(w))
              .sort(
                (a, b) =>
                  Number(b.slice(-2) === answer.slice(-2)) -
                  Number(a.slice(-2) === answer.slice(-2)),
              )[0]
          : other.title;
      if (
        !byDefinition &&
        kind !== "Boşluk" &&
        (named(cue, other.title) ||
          normalize(other.title).startsWith(normalize(n.title)) ||
          normalize(n.title).startsWith(normalize(other.title)))
      )
        continue;
      if (
        !candidate ||
        candidate.length > 420 ||
        named(prompt, candidate) ||
        choices.some((x) => normalize(x) === normalize(candidate))
      )
        continue;
      choices.push(candidate);
      feedback.push(
        (
          (byDefinition
            ? "Bu ifade “" +
              other.title +
              "” başlığına ait. “" +
              n.title +
              "” tanımıyla karşılaştır. " +
              n.definition
            : kind === "Boşluk"
              ? "Bu sözcük seçili cümlede geçmiyor. Kaynaktaki ifade “" + answer + "”. "
              : "“" +
                other.title +
                "” şu anlama gelir. " +
                other.definition +
                " Sorudaki ipucu ise “" +
                n.title +
                "” kavramına işaret eder.") +
          " (" +
          (byDefinition || kind === "Boşluk" ? n : other).c.sourceTitle.slice(0, 70) +
          ", s." +
          (byDefinition || kind === "Boşluk" ? n : other).c.pageNumber +
          ")"
        ).slice(0, 600),
      );
      if (choices.length >= size) break;
    }
    if (choices.length < size && n.definition.length <= 420) {
      kind = "Kavram";
      hint = undefined;
      prompt = "“" + n.title + "” için kaynakta verilen ifade hangisidir?";
      choices.splice(0, choices.length, n.definition);
      feedback.splice(0, feedback.length, n.definition);
      for (const o of pool) {
        if (
          o.definition.length > 420 ||
          named(prompt, o.definition) ||
          choices.some((x) => normalize(x) === normalize(o.definition))
        )
          continue;
        choices.push(o.definition);
        feedback.push(
          (
            "Bu açıklama “" +
            o.title +
            "” için verilmiş. Aradığın kavramın tanımı “" +
            n.definition +
            "”."
          ).slice(0, 600),
        );
        if (choices.length >= size) break;
      }
    }
    if (choices.length < 2) {
      const other =
        pool.find((p) => normalize(p.definition) !== normalize(n.definition)) ?? pool[0]!;
      kind = "Kavram";
      prompt = "“" + n.title + "” için kaynakta verilen ifade hangisidir?";
      choices.splice(0, 1, n.definition, other.definition);
      feedback.push("Bu açıklama “" + other.title + "” ile ilgilidir.");
    }
    const position =
      (i + Array.from(n.definition).reduce((v, c) => v + c.charCodeAt(0), 0)) % choices.length;
    choices.splice(position, 0, choices.shift()!);
    feedback.splice(position, 0, feedback.shift()!);
    return { prompt: prompt.slice(0, 750), kind, hint, choices, feedback, answer: position };
  });
  return { selected, assessment: { ...options, questions } };
}
