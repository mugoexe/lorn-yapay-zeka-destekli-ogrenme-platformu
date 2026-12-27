// @vitest-environment node
import { it, expect } from "vitest";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { db } from "@/server/db";
import {
  createNotebookForUser,
  uploadFileSourceToNotebook,
  generateNotebookSummaryForUser,
} from "@/features/notebook-studio/service";
import { generateStudioArtifactForUser } from "@/features/notebook-studio/studio-service";
const dir = (process.env.LORN_BENCHMARK_DIR ?? "") + "/";
it.runIf(process.env.LORN_BENCHMARK_DIR)(
  "Alfa 10 araçlarının ders sayfası kapsamı",
  async () => {
    const files = (await readdir(dir)).filter((s) => s.endsWith(".pdf")).sort();
    if (files.length !== 8) throw Error("8 PDF bekleniyordu");
    const report = [];
    for (const ids of [
      ...files.map((_, i) => [i]),
      [1, 6, 7],
      [6, 7, 1],
      [0, 1, 2, 3, 4, 5],
      [1, 2, 3, 4, 5, 0],
    ]) {
      const user = await db.user.create({
        data: {
          name: "Karşılaştırma",
          email: crypto.randomUUID() + "@example.test",
          passwordHash: "test",
        },
      });
      const actor = { ...user, role: "STUDENT" as const };
      const { id: notebookId } = await createNotebookForUser(
        { title: "Ders notu", description: "", folderId: null },
        actor,
      );
      for (const i of ids)
        await uploadFileSourceToNotebook(
          {
            notebookId,
            originalFilename: "Ders" + i + ".pdf",
            mimeType: "application/pdf",
            buffer: await readFile(dir + files[i]),
          },
          actor,
        );
      const group: Record<string, unknown> = { ids };
      report.push(group);
      for (const style of ["academic", "short", "exam", "detailed"] as const) {
        try {
          const r = await generateNotebookSummaryForUser(
            { notebookId, summaryStyle: style },
            actor,
          );
          expect
            .soft(new Set(r.message.citations.map((c) => c.sourceId)).size, style)
            .toBe(ids.length);
          group[style] = {
            model: r.model,
            pages: r.message.citations.map((c) => [c.sourceTitle, c.pageNumber]),
            text: r.message.content,
          };
        } catch (e) {
          group[style] = { error: String(e) };
        }
      }
      for (const artifactType of [
        "FLASHCARDS",
        "TEST",
        "REPORT",
        "SLIDE_DECK",
        "VIDEO_OVERVIEW",
        "MIND_MAP",
        "AUDIO_OVERVIEW",
        "INFOGRAPHIC",
      ] as const) {
        try {
          const r = await generateStudioArtifactForUser({ notebookId, artifactType }, actor);
          const proofs = r.artifact.proofs ?? [];
          expect.soft(new Set(proofs.map((p) => p.sourceId)).size, artifactType).toBe(ids.length);
          expect.soft(proofs.every((p) => p.version && p.excerpt && p.pdf)).toBe(true);
          const output = r.artifact.payload;
          if ("cards" in output) {
            expect
              .soft(output.cards.every((c) => !!c.hint && !/[\p{Co}�]/u.test(c.term)))
              .toBe(true);
            if (artifactType === "TEST") {
              expect.soft(output.assessment?.questions.length).toBe(10);
              for (const [i, q] of (output.assessment?.questions ?? []).entries()) {
                expect.soft(q.feedback[q.answer]).toBe(proofs[i]?.excerpt);
                expect.soft(q.feedback.length).toBe(q.choices.length);
                expect.soft(new Set(q.choices).size).toBe(q.choices.length);
                expect.soft(q.choices[q.answer]).toBeTruthy();
              }
            }
          }
          if (
            ids.length === 1 &&
            ["REPORT", "SLIDE_DECK", "VIDEO_OVERVIEW"].includes(artifactType)
          ) {
            expect
              .soft(Math.max(...proofs.map((p) => p.pageNumber)))
              .toBeGreaterThan([39, 42, 46, 47, 49, 46, 46, 29][ids[0]!]! / 2);
          }
          group[artifactType] = {
            mode: r.production,
            data: r.artifact.payload,
            proofs: r.artifact.proofs?.map((c) => [c.sourceTitle, c.pageNumber]),
          };
        } catch (e) {
          group[artifactType] = { error: String(e) };
        }
      }
      for (const [name, output] of Object.entries(group)) {
        if (name !== "ids") expect.soft(output, name).not.toHaveProperty("error");
      }
      await db.user.delete({ where: { id: user.id } });
    }
    if (process.env.LORN_BENCHMARK_FILE)
      await writeFile(process.env.LORN_BENCHMARK_FILE, JSON.stringify(report), { mode: 0o600 });
  },
  180000,
);
