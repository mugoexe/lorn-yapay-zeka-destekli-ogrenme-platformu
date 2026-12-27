import { readingNotes, sampleNotes, type Note } from "./reading";
import { spread } from "./course";
import { conceptMap, podcastScript } from "./study-material";
import DOMPurify from "isomorphic-dompurify";
import { assertAndRecordAiQuota } from "@/server/ai/provider";
import { invokeStructuredJsonWithConfig, resolveUserAiConfig } from "@/server/ai/runtime-client";
import {
  sanitizeUntrustedChunkText,
  wrapChunksInSourceContextXml,
  type PromptChunkContext,
} from "@/server/ai/prompts/notebook";
import {
  buildStudioSystemPrompt,
  validateStudioPayloadByType,
  type StudioArtifactType,
  type StudioOutputUnion,
} from "@/server/ai/schemas/studio";

interface ExtractedConcept {
  note?: Note;
  term: string;
  definition: string;
  hint: string;
  sourceRef: string;
}

function sanitizeDeepValue<T>(val: T): T {
  if (typeof val === "string") {
    return DOMPurify.sanitize(val, { ALLOWED_TAGS: [] }).trim() as unknown as T;
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeDeepValue(item)) as unknown as T;
  }
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = sanitizeDeepValue(v);
    }
    return out as T;
  }
  return val;
}

function extractConceptsFromChunks(
  notebookTitle: string,
  chunks: readonly PromptChunkContext[],
): ExtractedConcept[] {
  const shared = readingNotes(chunks);
  if (shared.length >= 2)
    return sampleNotes(shared, 40).map((p) => ({
      term: p.title,
      definition: p.definition.slice(0, 420),
      hint: p.why.slice(0, 260),
      sourceRef: p.c.sourceTitle.slice(0, 124) + " (s." + p.c.pageNumber + ")",
      note: p,
    }));
  const concepts: ExtractedConcept[] = [];
  const seenTerms = new Set<string>();

  for (const chunk of chunks) {
    const clean = sanitizeUntrustedChunkText(chunk.content);
    const sourceRef = `${chunk.sourceTitle} (s.${chunk.pageNumber})`;
    const sentences = clean
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 15);

    for (const sentence of sentences) {
      // "Terim = Tanım" veya "Terim: Tanım" veya ilk birkaç kelime -> cümle çıkarımı
      const sepMatch = sentence.match(/^([^:=—-]{2,65})\s*[:=—-]\s*(.{8,400})$/);
      let term = "";
      let definition = "";

      if (sepMatch?.[1] && sepMatch[2]) {
        term = sepMatch[1].replace(/^[-•*]\s*/, "").trim();
        definition = sepMatch[2].trim();
      } else {
        const words = sentence.replace(/^[-•*]\s*/, "").split(/\s+/);
        if (words.length >= 5) {
          term = words
            .slice(0, 3)
            .join(" ")
            .replace(/[.,;:]/g, "");
          definition = sentence;
        }
      }

      const normKey = term.toLocaleLowerCase("tr-TR");
      if (term.length >= 2 && definition.length >= 8 && !seenTerms.has(normKey)) {
        seenTerms.add(normKey);
        concepts.push({
          term: term.slice(0, 110),
          definition: definition.slice(0, 420),
          hint: `${chunk.sourceTitle} s.${chunk.pageNumber}`,
          sourceRef,
        });
      }
      if (concepts.length >= 14) break;
    }
    if (concepts.length >= 14) break;
  }

  // Çok kısa tek cümleli kaynaklarda dahi en az 2 geçerli kavram garantisi
  if (concepts.length < 2) {
    const first = chunks[0];
    const fallbackRef = first ? `${first.sourceTitle} (s.${first.pageNumber})` : "Kaynak s.1";
    const text = first ? sanitizeUntrustedChunkText(first.content) : notebookTitle;
    concepts.push(
      {
        term: `${notebookTitle.slice(0, 50)} — Ana Kavram`,
        definition: text.slice(0, 300) || "Seçili ders kaynağının temel kavram özeti.",
        hint: fallbackRef,
        sourceRef: fallbackRef,
      },
      {
        term: `${notebookTitle.slice(0, 50)} — Uygulama İlkesi`,
        definition:
          text.slice(120, 420).trim() || `${text.slice(0, 220)} (Uygulama ve değerlendirme boyutu)`,
        hint: fallbackRef,
        sourceRef: fallbackRef,
      },
    );
  }

  return concepts;
}

function buildLocalStudioPayload(
  artifactType: StudioArtifactType,
  notebookTitle: string,
  chunks: readonly PromptChunkContext[],
  collect?: (p: Note) => void,
): StudioOutputUnion {
  if (artifactType === "MIND_MAP") {
    const map = conceptMap(chunks, notebookTitle, collect);
    if (map) return map;
  }
  if (artifactType === "AUDIO_OVERVIEW") {
    const script = podcastScript(chunks, notebookTitle, collect);
    if (script) return script;
  }
  const all = extractConceptsFromChunks(notebookTitle, chunks);
  const deck = artifactType === "FLASHCARDS" || artifactType === "TEST";
  const notes = all.flatMap((c) => (c.note ? [c.note] : []));
  const count = artifactType === "VIDEO_OVERVIEW" ? 8 : 10;
  const chosen = new Set(sampleNotes(notes, count));
  const concepts = deck
    ? all
    : notes.length
      ? all.filter((c) => c.note && chosen.has(c.note))
      : spread(all, count);
  for (const p of concepts) if (p.note) collect?.(p.note);

  const shortTitle = notebookTitle.slice(0, 75);

  switch (artifactType) {
    case "FLASHCARDS":
    case "TEST":
      return {
        deckTitle:
          artifactType === "FLASHCARDS"
            ? `${shortTitle} — Studio Bilgi Kartları`
            : `${shortTitle} — Studio Değerlendirme Sınavı`,
        deckDescription: `Seçili PDF kaynaklarından otomatik sentezlenen ${concepts.length} kavramlık çalışma seti.`,
        cards: concepts.map((c) => ({
          term: c.term,
          definition: c.definition,
          hint: c.hint,
          sourceRef: c.sourceRef,
        })),
      };

    case "AUDIO_OVERVIEW": {
      const turns = spread(concepts, 6).flatMap((c, idx) => [
        {
          speaker: "OGRENCI" as const,
          text:
            idx === 0
              ? `Bugün ${shortTitle} kaynaklarındaki "${c.term}" kavramıyla başlayalım mı? Neden bu kadar önemli?`
              : `Peki "${c.term}" başlığını sınav ve uygulama açısından nasıl özetleyebiliriz?`,
          sourceRef: c.sourceRef,
        },
        {
          speaker: "ANLATICI" as const,
          text: `${c.term} kısaca şöyle tanımlanır: ${c.definition}`,
          sourceRef: c.sourceRef,
        },
      ]);
      return {
        title: `${shortTitle} — Sesli Ders Özeti`,
        estimatedMinutes: Math.max(2, Math.ceil(turns.length * 0.4)),
        turns,
      };
    }

    case "SLIDE_DECK":
      return {
        deckTitle: `${shortTitle} — Ders Sunumu`,
        slides: concepts.map((c, idx) => ({
          slideNumber: idx + 1,
          heading: c.term,
          bullets: [c.definition.slice(0, 320), `Kaynak Referansı: ${c.sourceRef}`],
          speakerNote: `Bu slaytta ${c.term} kavramının tanımını ve kaynak bağlamını vurgulayın.`,
          sourceRef: c.sourceRef,
        })),
      };

    case "VIDEO_OVERVIEW":
      return {
        title: `${shortTitle} — Videolu Görsel Özet`,
        scenes: concepts.map((c, idx) => ({
          sceneNumber: idx + 1,
          visualBadge: `Sahne ${idx + 1}`,
          headline: c.term,
          keyTakeaway: c.definition.slice(0, 360),
          narration: `${idx + 1}. bölümde ${c.term} kavramını inceliyoruz. ${c.definition}`,
          sourceRef: c.sourceRef,
        })),
      };

    case "MIND_MAP": {
      const grouped = new Map<string, string[]>();
      for (const c of spread(concepts, 6)) {
        const key = c.term.length >= 2 && c.term.length <= 90 ? c.term : c.sourceRef.slice(0, 70);
        const list = grouped.get(key) ?? [];
        if (list.length < 5) {
          list.push((key === c.term ? c.definition : c.term + " · " + c.definition).slice(0, 110));
        }
        grouped.set(key, list);
      }
      const branches = Array.from(grouped.entries()).map(([sourceLabel, children], idx) => ({
        id: `branch-${idx + 1}`,
        label: sourceLabel,
        children,
      }));

      if (branches.length < 2) {
        const firstChildren = concepts.slice(0, 2).map((c) => c.term);
        const secondChildren = concepts.slice(1).map((c) => c.definition.slice(0, 75));
        return {
          rootTopic: shortTitle,
          branches: [
            { id: "b-core", label: "Temel Kavramlar", children: firstChildren },
            { id: "b-apps", label: "Tanım ve İlkeler", children: secondChildren },
          ],
        };
      }

      return {
        rootTopic: shortTitle,
        branches: branches.slice(0, 6),
      };
    }

    case "REPORT":
      return {
        reportTitle: `${shortTitle} — Kapsamlı Çalışma Kılavuzu`,
        executiveOverview: `Bu rapor, not defterinizdeki seçili kaynaklardan (${chunks.length} metin parçası) doğrulanabilir alıntılarla sentezlenmiştir.`,
        sections: concepts.map((c) => ({
          heading: c.term,
          summary: c.definition,
          keyPoints: [
            c.hint || c.note?.question || "Bu bilgiyi bir örnekte nasıl kullanırsın?",
            "Kaynak · " + c.sourceRef,
          ],
          sourceRef: c.sourceRef,
        })),
      };

    case "INFOGRAPHIC":
      return {
        headline: `${shortTitle} — Hızlı Kavram İnfografiği`,
        subtitle: "Sınav öncesi kritik terimler, formüller ve kaynak özeti",
        blocks: concepts.map((c, idx) => ({
          tag: c.note
            ? c.note.c.sourceTitle.slice(0, 32) + " · s." + c.note.c.pageNumber
            : c.sourceRef.slice(-45),
          symbolOrMetric: `#0${idx + 1}`,
          title: c.term.slice(0, 85),
          explanation: c.definition.slice(0, 280),
        })),
      };
  }
}

export async function synthesizeStudioOutput(params: {
  userId: string;
  artifactType: StudioArtifactType;
  notebookTitle: string;
  chunks: readonly PromptChunkContext[];
  collect?: (p: Note) => void;
  onProduction?: (label: string) => void;
}): Promise<StudioOutputUnion> {
  const aiCfg = await resolveUserAiConfig(params.userId);
  const activeModel = aiCfg.modelLabel;

  const plan = sampleNotes(readingNotes(params.chunks), 10);
  const xmlContext = wrapChunksInSourceContextXml(
    plan.length >= 2 ? plan.map((n) => n.c) : spread([...params.chunks], 10),
  );
  await assertAndRecordAiQuota(
    params.userId,
    `STUDIO_${params.artifactType}`,
    activeModel,
    false,
    Math.ceil(xmlContext.length / 4),
    350,
    aiCfg.usesSystemQuota,
  );

  let rawCandidate: unknown;

  try {
    const rawJsonText =
      params.artifactType === "TEST"
        ? null
        : await invokeStructuredJsonWithConfig(
            aiCfg,
            buildStudioSystemPrompt(params.artifactType),
            `${xmlContext}\n\nNot Defteri Başlığı: ${params.notebookTitle}\nİstenen Studio Çıktısı: ${params.artifactType}`,
          );
    params.onProduction?.(rawJsonText ? "Model · " + activeModel : "Kaynak metninden yerel üretim");
    rawCandidate = rawJsonText
      ? JSON.parse(rawJsonText)
      : buildLocalStudioPayload(
          params.artifactType,
          params.notebookTitle,
          params.chunks,
          params.collect,
        );
  } catch {
    params.onProduction?.("Model yanıtı alınamadı. Kaynak metni kullanıldı.");
    rawCandidate = buildLocalStudioPayload(
      params.artifactType,
      params.notebookTitle,
      params.chunks,
      params.collect,
    );
  }

  // 1. Önce DOMPurify ile tüm metin alanlarını XSS'e karşı temizle
  const sanitized = sanitizeDeepValue(rawCandidate);

  // 2. .strict() Zod şemasıyla doğrula; LLM şema dışı veri ürettiyse deterministik yerel çıktıya güvenli düş
  try {
    return validateStudioPayloadByType(params.artifactType, sanitized);
  } catch {
    params.onProduction?.("Model çıktısı doğrulanamadı. Kaynak metni kullanıldı.");
    const fallback = sanitizeDeepValue(
      buildLocalStudioPayload(
        params.artifactType,
        params.notebookTitle,
        params.chunks,
        params.collect,
      ),
    );
    return validateStudioPayloadByType(params.artifactType, fallback);
  }
}
