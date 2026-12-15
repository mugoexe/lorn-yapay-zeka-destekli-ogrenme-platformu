import { GoogleGenAI } from "@google/genai";
import DOMPurify from "isomorphic-dompurify";
import { getEnv } from "@/server/env";
import { assertAndRecordAiQuota } from "@/server/ai/provider";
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
          term = words.slice(0, 3).join(" ").replace(/[.,;:]/g, "");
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
          text.slice(120, 420).trim() ||
          `${text.slice(0, 220)} (Uygulama ve değerlendirme boyutu)`,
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
): StudioOutputUnion {
  const concepts = extractConceptsFromChunks(notebookTitle, chunks);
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
      const turns = concepts.slice(0, 6).flatMap((c, idx) => [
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
        slides: concepts.slice(0, 6).map((c, idx) => ({
          slideNumber: idx + 1,
          heading: c.term,
          bullets: [
            c.definition,
            `Kaynak Referansı: ${c.sourceRef}`,
          ],
          speakerNote: `Bu slaytta ${c.term} kavramının tanımını ve kaynak bağlamını vurgulayın.`,
          sourceRef: c.sourceRef,
        })),
      };

    case "VIDEO_OVERVIEW":
      return {
        title: `${shortTitle} — Videolu Görsel Özet`,
        scenes: concepts.slice(0, 5).map((c, idx) => ({
          sceneNumber: idx + 1,
          visualBadge: `Sahne ${idx + 1}`,
          headline: c.term,
          keyTakeaway: c.definition,
          narration: `${idx + 1}. bölümde ${c.term} kavramını inceliyoruz. ${c.definition}`,
          sourceRef: c.sourceRef,
        })),
      };

    case "MIND_MAP": {
      const grouped = new Map<string, string[]>();
      for (const c of concepts.slice(0, 10)) {
        const key = c.sourceRef.slice(0, 70);
        const list = grouped.get(key) ?? [];
        if (list.length < 5) {
          list.push(`${c.term}: ${c.definition.slice(0, 65)}`);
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
        sections: concepts.slice(0, 6).map((c) => ({
          heading: c.term,
          summary: c.definition,
          keyPoints: [c.definition, `Doğrulama Kaynağı: ${c.sourceRef}`],
          sourceRef: c.sourceRef,
        })),
      };

    case "INFOGRAPHIC":
      return {
        headline: `${shortTitle} — Hızlı Kavram İnfografiği`,
        subtitle: "Sınav öncesi kritik terimler, formüller ve kaynak özeti",
        blocks: concepts.slice(0, 6).map((c, idx) => ({
          tag: c.sourceRef.slice(0, 45),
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
}): Promise<StudioOutputUnion> {
  const env = getEnv();
  const activeModel =
    env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY.trim().length > 0
      ? env.AI_MODEL_FAST
      : "lorn-local-studio-v1";

  const xmlContext = wrapChunksInSourceContextXml(params.chunks);
  await assertAndRecordAiQuota(
    params.userId,
    `STUDIO_${params.artifactType}`,
    activeModel,
    false,
    Math.ceil(xmlContext.length / 4),
    350,
  );

  let rawCandidate: unknown;

  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY.trim().length > 0) {
    try {
      const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
      const res = await client.models.generateContent({
        model: env.AI_MODEL_FAST,
        contents: `${xmlContext}\n\nNot Defteri Başlığı: ${params.notebookTitle}\nİstenen Studio Çıktısı: ${params.artifactType}`,
        config: {
          systemInstruction: buildStudioSystemPrompt(params.artifactType),
          responseMimeType: "application/json",
          temperature: 0.25,
        },
      });
      rawCandidate = JSON.parse(res.text ?? "{}");
    } catch {
      rawCandidate = buildLocalStudioPayload(
        params.artifactType,
        params.notebookTitle,
        params.chunks,
      );
    }
  } else {
    rawCandidate = buildLocalStudioPayload(
      params.artifactType,
      params.notebookTitle,
      params.chunks,
    );
  }

  // 1. Önce DOMPurify ile tüm metin alanlarını XSS'e karşı temizle
  const sanitized = sanitizeDeepValue(rawCandidate);

  // 2. .strict() Zod şemasıyla doğrula; LLM şema dışı veri ürettiyse deterministik yerel çıktıya güvenli düş
  try {
    return validateStudioPayloadByType(params.artifactType, sanitized);
  } catch {
    const fallback = sanitizeDeepValue(
      buildLocalStudioPayload(params.artifactType, params.notebookTitle, params.chunks),
    );
    return validateStudioPayloadByType(params.artifactType, fallback);
  }
}

