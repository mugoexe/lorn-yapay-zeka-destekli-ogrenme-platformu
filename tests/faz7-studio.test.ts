import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import {
  studioArtifactTypeSchema,
  validateStudioPayloadByType,
  type StudioArtifactType,
} from "@/server/ai/schemas/studio";
import { addPastedSourceForUser, createNotebookForUser } from "@/features/notebook-studio/service";
import {
  approveDeck,
  generateStudioArtifactForUser,
  listNotebookStudioArtifacts,
} from "@/features/notebook-studio/studio-service";
import { getStudySessionDeck } from "@/features/study/service";
import { generateTestQuestions } from "@/features/test-engine/generator";
import { registerUser } from "@/features/auth/service";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";

describe("Faz 7 — Studio 8 Dönüşüm Aracı, PDF -> SM-2 Kart/Test Köprüsü ve Şema Güvenliği", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it(".strict() Studio Zod şemaları tanımsız yabancı alanları deterministik olarak reddeder", () => {
    expect(() =>
      validateStudioPayloadByType("MIND_MAP", {
        rootTopic: "Makine Öğrenmesi",
        branches: [
          { id: "1", label: "Sınıflandırma", children: ["Precision", "Recall"] },
          { id: "2", label: "Regresyon", children: ["RMSE", "MAE"] },
        ],
        evilExtraField: true,
      }),
    ).toThrow();
  });

  it("8 Studio aracının tamamını seçili kaynaklardan üretir, XSS temizler, Kart/Test köprülerini ve geçmiş önbelleğini doğrular", async () => {
    const tag = `${Date.now()}`;
    const owner = await registerUser({
      name: "Faz7 Öğrenci",
      email: `faz7-owner-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });
    const intruder = await registerUser({
      name: "Faz7 Yetkisiz",
      email: `faz7-intruder-${tag}@lorn.test`,
      password: "Password123!",
      role: "STUDENT",
    });

    const notebook = await createNotebookForUser(
      {
        title: `Otomasyon ve AI Sentez Defteri ${tag}`,
        description: "Studio uçtan uca test defteri",
        folderId: null,
      },
      owner,
    );

    await addPastedSourceForUser(
      {
        notebookId: notebook.id,
        title: "ML_Metrikler_Ders_Notu.md",
        content: [
          "Precision (Kesinlik): TP / (TP + FP) formülüyle hesaplanır ve spam filtrelemede hayati önem taşır. <script>alert(1)</script>",
          "Recall (Duyarlılık): TP / (TP + FN) formülüyle hesaplanır ve kanser teşhisinde kaçırılan vakaları önler.",
          "F1-Skoru: Kesinlik ve duyarlılığın harmonik ortalamasıdır ve dengesiz veri setlerinde güvenilirdir.",
          "RMSE: Kök ortalama kare hata metriğidir ve büyük regresyon sapmalarına ağır ceza verir.",
        ].join("\n"),
        sourceType: "TEXT",
      },
      owner,
    );

    // IDOR: Yetkisiz kullanıcı başkasının özel defterinden Studio üretimi yapamaz (403)
    await expect(
      generateStudioArtifactForUser(
        { notebookId: notebook.id, artifactType: "MIND_MAP" },
        intruder,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 8 Studio aracının tamamını üret ve doğrula
    const allTypes = studioArtifactTypeSchema.options as readonly StudioArtifactType[];
    for (const aType of allTypes) {
      const created = await generateStudioArtifactForUser(
        { notebookId: notebook.id, artifactType: aType },
        owner,
      );
      expect(created.reusedFromHistory).toBe(false);
      expect(created.artifact.artifactType).toBe(aType);
      // DOMPurify <script> etiketlerini tamamen temizlemiş olmalı
      expect(JSON.stringify(created.artifact.payload)).not.toContain("<script>");

      if (aType === "FLASHCARDS" || aType === "TEST") {
        expect(created.artifact.linkedSetId).toBeNull();
        const indices = created.artifact.proofs!.map((_, i) => i);
        await expect(approveDeck(created.artifact.id, indices, intruder)).rejects.toMatchObject({
          statusCode: 404,
        });
        const [id, same] = await Promise.all([
          approveDeck(created.artifact.id, indices, owner),
          approveDeck(created.artifact.id, indices, owner),
        ]);
        expect(same).toBe(id);
        const existing = await generateStudioArtifactForUser(
          { notebookId: notebook.id, artifactType: aType },
          owner,
        );
        expect(existing.artifact.linkedSetId).toBe(id);
        created.artifact = existing.artifact;
      }
      if (aType === "FLASHCARDS") {
        expect(created.artifact.linkedSetId).toBeTruthy();
        expect(created.artifact.targetUrl).toBe(`/sets/${created.artifact.linkedSetId}/study`);
        // Üretilen kart seti doğrudan Faz 3 SM-2 çalışma motorunda açılabiliyor mu?
        const sm2Deck = await getStudySessionDeck(created.artifact.linkedSetId!, owner);
        expect(sm2Deck.cards.length).toBeGreaterThanOrEqual(2);
      }

      if (aType === "TEST") {
        expect(created.artifact.linkedSetId).toBeTruthy();
        expect(created.artifact.targetUrl).toBe(`/sets/${created.artifact.linkedSetId}/test`);
        // Üretilen sınav seti doğrudan Faz 4 sınav motorunda soru üretebiliyor mu?
        const sm2Deck = await getStudySessionDeck(created.artifact.linkedSetId!, owner);
        const exam = generateTestQuestions(sm2Deck.cards, {
          questionCount: sm2Deck.cards.length,
          answerWith: "BOTH",
          includeTrueFalse: true,
          includeMultipleChoice: true,
          includeMatching: true,
          includeWritten: true,
        });
        expect(exam.length).toBeGreaterThanOrEqual(2);
      }
    }

    // Aynı kaynak seçimiyle tekrar istendiğinde token harcamadan geçmişten anında döner
    const cachedAgain = await generateStudioArtifactForUser(
      { notebookId: notebook.id, artifactType: "FLASHCARDS" },
      owner,
    );
    expect(cachedAgain.reusedFromHistory).toBe(true);

    const history = await listNotebookStudioArtifacts(notebook.id, owner);
    expect(history).toHaveLength(8);

    await db.user.deleteMany({ where: { id: { in: [owner.id, intruder.id] } } });
  }, 25_000);
});
