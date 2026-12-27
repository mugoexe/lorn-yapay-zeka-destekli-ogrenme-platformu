import { it, expect, vi } from "vitest";
import { db } from "@/server/db";
import { coachPlan } from "@/features/progress/actions";
import { requireAuth } from "@/server/auth/guards";
vi.mock("@/server/auth/guards", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/auth/guards")>()),
  requireAuth: vi.fn(),
}));
it("Koç model isteğini sayılarla sınırlar ve geçersiz yanıtta yerel plana döner", async () => {
  const actor = await db.user.create({
    data: {
      name: "Özel öğrenci",
      passwordHash: "mock",
      email: crypto.randomUUID() + "@lorn.test",
      aiProviderPref: "OLLAMA",
    },
  });
  vi.mocked(requireAuth).mockResolvedValue({ ...actor, role: "STUDENT" });

  const request = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        message: { content: JSON.stringify({ practice: "teach", finish: "example" }) },
      }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: { content: '{"steps":[]}' } }),
    });
  vi.stubGlobal("fetch", request);
  try {
    await db.studySet.create({
      data: {
        ownerId: actor.id,
        title: "Özel set",
        cards: { create: { term: "Gizli terim", definition: "Gizli tanım", position: 0 } },
      },
    });
    expect(await coachPlan(42)).toHaveProperty("error");
    expect(request).not.toHaveBeenCalled();
    expect(await coachPlan(5)).toMatchObject({
      steps: [
        expect.stringContaining("4 dakika • Bir kart seç"),
        expect.stringContaining("1 dakika • Kavramın"),
      ],
      source: "Yapay zekâ koçu",
    });
    const body = JSON.parse(request.mock.calls[0]![1].body);
    expect(JSON.parse(body.messages[1].content)).toEqual({
      minutes: 5,
      weakCards: 0,
      reviewedCards: 0,
      testPercent: null,
      questions: 0,
    });
    expect((await coachPlan(5)).source).toContain("Yerel çalışma planı");
    expect(request).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
    await db.user.delete({ where: { id: actor.id } });
  }
});
