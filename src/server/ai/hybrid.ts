import { requestOf, verified } from "./request";
import type { Answer, focus } from "./evidence";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";

export type Strategy =
  | "cache"
  | "local-tool"
  | "local-extract"
  | "no-evidence"
  | "clarify"
  | "interpret"
  | "synthesize"
  | "deep-summary"
  | "template"
  | "offline";

function interpretation(q: string) {
  return /\b(?:yorumla\w*|yorumun\w*|degerlendir\w*|gerekcelendir\w*|tartis\w*|sentez\w*|analiz et\w*|sonuc cikar\w*|ne anlama geliyor|nasil etkiler|neden onemli|avantaj\w*|dezavantaj\w*|baglanti kur\w*|iliski kur\w*|neden sonuc|acikla\w*|onerirsin)\b/.test(
    q,
  );
}

// Expand only after evaluating the local evidence. A small selection already
// fits in the context, so re-ranking cannot discover any extra passages.
export function needsSemanticSearch(strategy: Strategy, count: number, limit: number) {
  return count >= limit && ["clarify", "interpret", "synthesize", "no-evidence"].includes(strategy);
}
export function chooseStrategy(
  question: string,
  chunks: readonly Chunk[],
  ranked: ReturnType<typeof focus>,
  answer: Answer,
  tool: boolean,
): Strategy {
  const { q, parts, time, ordinal, fields } = requestOf(question);
  const combine =
    /sentez|kaynaklar aras|belgeler aras|ortak yon|birlikte degerlendir|iliski\w* (?:kur|yorumla)|baglanti kur/.test(
      q,
    );
  const open = interpretation(q);
  const candidates = ranked.filter((p) => p.hits > 0);
  const distinct = new Set(candidates.map((p) => p.sourceId)).size;
  if (!answer.usedCitationIndices.length || !verified(question, answer, chunks)) {
    // A missing deterministic value must never become a guess. For an open
    // question allow a draft only when the original keywords occur together.
    if (
      !tool &&
      !time &&
      !ordinal &&
      !fields.length &&
      !/kac|hesap|oran|sayi|bedel|ucret|tarih|ne zaman/.test(q) &&
      candidates.some((p) => p.hits >= 2)
    ) {
      if (combine && distinct >= 2) return "synthesize";
      if (open && !combine) return "interpret";
    }
    return "no-evidence";
  }
  const citations = new Set(answer.usedCitationIndices);
  const sources = new Set(chunks.filter((c) => citations.has(c.refIndex)).map((c) => c.sourceId));
  // Preserve formulas, contradictions, permissions and qualifiers exactly, even if asked to explain.
  const protectedAnswer =
    /[×÷=]|\*\*(Çelişki|Çıkarım|Ortak koşul)|doğrulanam|yeterli kanıt/i.test(
      answer.answerMarkdown,
    ) || /hesapla|toplam|tablo|yuzde|kac dakika|kac adet|izin|yasak|istisna|tutarli|celis/.test(q);
  if (
    /orneg|ornek/.test(q) &&
    /kac/.test(q) &&
    answer.usedCitationIndices.length === 1 &&
    /\d/.test(answer.answerMarkdown.replace(/\[\d+\]/g, "")) &&
    candidates.some((p) => answer.usedCitationIndices.includes(p.refIndex) && p.hits >= 2)
  )
    return tool ? "local-tool" : "local-extract";
  if (protectedAnswer) return tool ? "local-tool" : "local-extract";
  if (distinct >= 2 && (combine || (open && sources.size > 1))) return "synthesize";
  if (
    tool &&
    /neden onemli|dezavantaj|avantaj/.test(q) &&
    /Neden önemli\?/i.test(answer.answerMarkdown) &&
    !/yorumla|degerlendir/.test(q)
  )
    return "local-tool";
  if (
    tool &&
    ((/neden onemli/.test(q) && !combine) ||
      (/ornek/.test(q) &&
        answer.answerMarkdown.includes("**Örnek**") &&
        !/yorumla|degerlendir/.test(q)))
  )
    return "local-tool";
  if (open) return "interpret";
  if (tool) return "local-tool";
  const first = ranked.find((p) => citations.has(p.refIndex));
  const tied =
    first &&
    ranked.some(
      (p) =>
        p.sourceId !== first.sourceId &&
        p.score >= first.score - 1 &&
        p.hits >= first.hits &&
        p.best !== first.best,
    );
  if (
    !first ||
    tied ||
    parts.length > 1 ||
    /\b(?:ne zaman|acaba|olabilir mi|bunu|bunun|peki)\b/.test(q)
  )
    return "clarify";
  return first.hits >= 2 ||
    (first.hits === 1 && first.best.length >= 12 && /[.!]$/.test(first.best))
    ? "local-extract"
    : "clarify";
}

// Keep one high-ranking excerpt per source before filling remaining places.
// A one-source draft cannot satisfy an explicit cross-document request.
export function modelEvidence(
  focused: ReturnType<typeof focus>,
  local: Answer,
  strategy: Strategy,
  detailed: boolean,
) {
  const sorted = focused
    .filter((p) => p.hits > 0 || local.usedCitationIndices.includes(p.refIndex))
    .sort(
      (a, b) =>
        Number(local.usedCitationIndices.includes(b.refIndex)) -
          Number(local.usedCitationIndices.includes(a.refIndex)) || b.score - a.score,
    );
  const spread =
    strategy === "synthesize"
      ? sorted.filter((p, i) => sorted.findIndex((x) => x.sourceId === p.sourceId) === i)
      : [];
  const selected = [...new Set([...spread, ...sorted])].slice(0, detailed ? 4 : 3);
  return selected.map((p) => ({ ...p, content: detailed ? p.content.slice(0, 900) : p.best }));
}

// Constrain a model-assisted comparison to selecting verbatim sentences.
// Keep each excerpt attached to the same reference even if the model misorders it.
export function comparisonRows(local: Answer) {
  const lines = local.answerMarkdown.split("\n");
  if (lines.length !== 2 || local.usedCitationIndices.length !== 2) return;
  const rows = lines.map((line, i) => {
    const m = /^- \*\*(.+?)\*\* · (.+) \[(\d+)\]$/.exec(line);
    if (!m || Number(m[3]) !== local.usedCitationIndices[i]) return;
    const sentences = m[2]!.split(/(?<=[.!?])\s+(?=[A-ZÇÖĞŞÜİ])/u);
    if (sentences.length > 4 || sentences.some((s) => s.length < 12 || s.length > 420)) return;
    return { label: m[1]!, sentences, id: Number(m[3]) };
  });
  const [a, b] = rows;
  if (a && b && (a.sentences.length > 1 || b.sentences.length > 1)) return [a, b];
}
export function renderComparison(
  rows: NonNullable<ReturnType<typeof comparisonRows>>,
  indices: number[],
): Answer | undefined {
  if (
    indices.length !== 2 ||
    rows.some((r, i) => !Number.isInteger(indices[i]) || !r.sentences[indices[i]! - 1])
  )
    return;
  const line = (row: (typeof rows)[number], text: string) =>
    "- **" + row.label + "** · " + text + " [" + row.id + "]";
  const main = rows.map((r, i) => line(r, r.sentences[indices[i]! - 1]!));
  const extra = rows.flatMap((r, i) => {
    const rest = r.sentences.filter((_, j) => j !== indices[i]! - 1);
    return rest.length ? [line(r, rest.join(" "))] : [];
  });
  return {
    answerMarkdown: ["**Yan yana**", ...main, "", "**Ayrıntılar**", ...extra].join("\n"),
    usedCitationIndices: rows.map((r) => r.id),
  };
}
