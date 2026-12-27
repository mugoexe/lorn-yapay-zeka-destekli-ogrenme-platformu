import { conceptEvidence } from "./concept-evidence";
import { z } from "zod";
import { matches, roots } from "./passage";
import { requestOf, semantic, verified } from "./request";
import { quantities } from "./quantities";
import { inquiry } from "./inquiry";
import { relationships } from "./relationships";
import { measuredAnswer } from "./measurements";
import { focus, missing, type Answer } from "./evidence";
import type { PromptChunkContext as Chunk } from "./prompts/notebook";
import { invokeStructuredJsonWithConfig, type ResolvedAiConfig } from "./runtime-client";

const schema = z
  .object({
    tools: z
      .array(z.enum(["search", "calculate", "compare"]))
      .min(1)
      .max(3),
    queries: z.array(z.string().trim().min(1).max(160)).max(4),
  })
  .strict();
const system =
  'Türkçe belge sorusunu planla. Yalnız JSON döndür. {"tools":["search"],"queries":["kısa arama ifadesi"]}. tools yalnız "search", "calculate", "compare" içerebilir. İşlem veya tablo için ["search","calculate"], belgeler arası bağ için ["search","compare"] kullan. queries bir dizi olmalı. Her alt istek için ayrı anahtar sözcükler yaz. Tarihi ve koşulu koru. Soruyu cevaplama.';
export type Trace = {
  planner: "local" | "model" | "fallback";
  strategy?: import("./hybrid").Strategy;
  modelCalls?: number;
  semanticRetry?: boolean;
  timing?: { retrieval: number; local: number; model: number; verify: number; total: number };
  incomplete?: string[];
  rejection?: string;
  tools: string[];
  retry: boolean;
  checked: boolean;
  input: number;
  output: number;
};
export async function runTools(
  chunks: readonly Chunk[],
  question: string,
  cfg?: ResolvedAiConfig,
  call = invokeStructuredJsonWithConfig,
  focused = focus(chunks, question),
  signal?: AbortSignal,
) {
  const { parts, q } = requestOf(question);
  const trace: Trace = {
    planner: "local",
    tools: [],
    retry: false,
    checked: false,
    input: 0,
    output: 0,
  };
  let plan: z.infer<typeof schema> = { tools: ["search"], queries: parts };
  if (cfg) {
    trace.planner = "fallback";
    trace.input = system.length + question.length;
    try {
      const raw = await call(
        cfg,
        system,
        question,
        signal ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : AbortSignal.timeout(8000),
        112,
      );
      trace.output = raw?.length ?? 0;
      plan = schema.parse(JSON.parse(raw ?? ""));
      trace.planner = "model";
    } catch {
      /* The original question remains authoritative. */
    }
  }
  // Model terms can rank passages but cannot supply facts, file names, operands or code.
  const queries = plan.queries.map((s) => roots(semantic(s))).filter((keys) => matches(q, keys));
  const scores = chunks.map((c) => ({
    c,
    n: queries.reduce((v, keys) => v + matches(c.content, keys), 0),
  }));
  const ranked = scores.sort((a, b) => b.n - a.n).map((x) => x.c);
  let candidate: Answer | undefined;
  for (const tool of new Set(plan.tools)) {
    trace.tools.push(tool);
    if (tool === "calculate") candidate = quantities(chunks, question);
    if (
      tool === "compare" &&
      new Set(chunks.map((c) => c.sourceId)).size > 1 &&
      /tarih|celis|acilis|beklen|ortak|ikisinin/.test(q)
    )
      candidate ??= relationships(chunks, q, (facts, note) =>
        facts.length
          ? {
              answerMarkdown:
                facts
                  .map(
                    (f) => "- " + f.text.replace(/\[(\d+)\]/g, "($1)") + " [" + f.c.refIndex + "]",
                  )
                  .join("\n") + (note ? "\n" + note : ""),
              usedCitationIndices: [...new Set(facts.map((f) => f.c.refIndex))],
            }
          : missing,
      );
  }
  if (!trace.tools.includes("search")) trace.tools.push("search");

  let decision =
    candidate && verified(question, candidate, chunks)
      ? candidate
      : (inquiry(chunks, question) ?? measuredAnswer(focused, question));
  if (
    !decision?.usedCitationIndices.length ||
    /neden onemli|yorumla|birlikte degerlendir/.test(q)
  ) {
    const concept = conceptEvidence(chunks, question);
    if (concept && verified(question, concept, chunks)) decision = concept;
  }
  if (
    (!decision?.usedCitationIndices.length || !verified(question, decision, chunks)) &&
    ranked.some((c, i) => c !== chunks[i])
  ) {
    trace.retry = true;
    const retry = inquiry(ranked, question) ?? measuredAnswer(focus(ranked, question), question);
    if (retry && verified(question, retry, chunks)) decision = retry;
    else if (decision?.usedCitationIndices.length) decision = missing;
  }
  // For compound factual questions, recover only the unanswered clauses. Do not split a formula.
  if (
    parts.length > 1 &&
    !decision?.answerMarkdown.includes("Doğrulanamayan bölüm") &&
    !/en fazla|en az|en cok|en yuksek|en dusuk|birinci/.test(q) &&
    !/ornek|adim|yuzde|tablo|neden|tanim|hesap|fark|karsilastir|sirayla|tanimi/.test(q)
  ) {
    const results = parts.map((part) => {
      const keys = roots(part);
      const scoped = ranked.filter(
        (c) => matches(semantic(c.content), keys) >= Math.min(2, keys.length),
      );
      const a = inquiry(scoped, part);
      return a &&
        verified(part, a, scoped) &&
        matches(semantic(a.answerMarkdown), keys) >= Math.min(2, keys.length)
        ? a
        : undefined;
    });
    if (
      results.some((a) => !a) &&
      results.some(Boolean) &&
      !parts.every(
        (part) =>
          matches(semantic(decision?.answerMarkdown ?? ""), roots(part)) >=
          Math.min(2, roots(part).length),
      )
    ) {
      trace.retry = true;
      decision = {
        answerMarkdown: results
          .map((a, i) => a?.answerMarkdown ?? i + 1 + ". istek için yeterli kanıt yok.")
          .join("\n"),
        usedCitationIndices: [...new Set(results.flatMap((a) => a?.usedCitationIndices ?? []))],
      };
    }
  }
  return { decision, trace, ranked };
}
