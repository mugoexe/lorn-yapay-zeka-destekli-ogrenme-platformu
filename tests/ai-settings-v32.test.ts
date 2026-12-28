// @vitest-environment node
import { afterEach, beforeAll, afterAll, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { discoverOllama, desktopOllama, listLocalOllamaModels } from "@/server/ai/ollama-discovery";
import { resolveUserAiConfig } from "@/server/ai/runtime-client";
import {
  updateUserAiProviderSettings,
  verifyUserAiProviderSettings,
  discoverLocalOllamaModelsForUser,
} from "@/features/account/service";
const standard = "http://127.0.0.1:11434",
  custom = "http://127.0.0.1:12348",
  model = "qwen2.5:3b";
const actor = {
  id: crypto.randomUUID(),
  name: "Test",
  role: "STUDENT" as const,
  email: crypto.randomUUID() + "@example.test",
};
const tags = (...names: string[]) => Response.json({ models: names.map((name) => ({ name })) });
const enabled = () => vi.stubEnv("LORN_DESKTOP_MODE", "1");
const preference = () =>
  db.user.findUniqueOrThrow({
    where: { id: actor.id },
    select: {
      aiBaseUrl: true,
      aiModelPref: true,
      aiProviderPref: true,
      aiApiKeyEnc: true,
      aiKeyHint: true,
    },
  });
beforeAll(async () => {
  await db.user.create({ data: { ...actor, passwordHash: "mock" } });
});
afterAll(async () => {
  await db.user.delete({ where: { id: actor.id } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("Masaüstünde önce uygulamanın Ollama sunucusu aranır", async () => {
  enabled();
  const fn = vi.fn(async () => tags(model));
  vi.stubGlobal("fetch", fn);
  expect(await discoverOllama()).toMatchObject({ reachable: true, baseUrl: desktopOllama });
  expect(fn).toHaveBeenCalledTimes(1);
});
it("Standart sunucu tek başına çalışıyorsa bulunur", async () => {
  enabled();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValueOnce(Error("down")).mockResolvedValueOnce(tags(model)),
  );
  expect((await discoverOllama()).baseUrl).toBe(standard);
});
it("İki sunucu da çalışıyorsa kayıtlı ve modeli içeren tercih korunur", async () => {
  enabled();
  const fn = vi.fn(async () => tags(model));
  vi.stubGlobal("fetch", fn);
  expect((await discoverOllama(standard + "/", model)).baseUrl).toBe(standard);
  expect(fn).toHaveBeenCalledTimes(1);
});
it("İlk sunucuda yalnızca gömme modeli varsa diğer portta sohbet modelini bulur", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(tags("embeddinggemma:latest")).mockResolvedValueOnce(tags(model)),
  );
  expect((await discoverOllama(standard, model)).baseUrl).toBe(desktopOllama);
});
it("Hatalı JSON, beklenmeyen yanıt ve erişilemeyen sunucu aktif görünmez", async () => {
  const fn = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ status: "ok" }))
    .mockResolvedValueOnce(new Response("invalid"))
    .mockRejectedValue(Error("down"));
  vi.stubGlobal("fetch", fn);
  expect((await discoverOllama(standard)).reachable).toBe(false);
  expect((await discoverOllama(standard)).reachable).toBe(false);
  expect(fn).toHaveBeenCalledTimes(4);
});
it("Boş model listesi ile erişilemeyen sunucu ayırt edilir", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(tags()).mockRejectedValue(Error("down")));
  expect(await discoverOllama(standard)).toMatchObject({ reachable: true, models: [] });
});
it("Elle yazılan port ve özel servis adresi başka bir adrese geçmez", async () => {
  const fn = vi.fn().mockRejectedValue(Error("down"));
  vi.stubGlobal("fetch", fn);
  await discoverLocalOllamaModelsForUser(standard, actor, false, model);
  await discoverOllama(custom);
  expect(fn.mock.calls.map((x) => x[0])).toEqual([standard + "/api/tags", custom + "/api/tags"]);
});
it("Geçersiz adresler ve eksik ayarlar istek göndermeden reddedilir", async () => {
  const fn = vi.fn();
  vi.stubGlobal("fetch", fn);
  await expect(listLocalOllamaModels("geçersiz")).rejects.toThrow();
  await expect(verifyUserAiProviderSettings(actor, { provider: "UNKNOWN" })).rejects.toThrow();
  await expect(verifyUserAiProviderSettings(actor, { provider: "GEMINI_BYOK" })).rejects.toThrow();
  expect(fn).not.toHaveBeenCalled();
});
it("Eski masaüstü tercihi veritabanına yazmadan çalışan adrese yönelir", async () => {
  enabled();
  await updateUserAiProviderSettings({ provider: "OLLAMA", model, baseUrl: standard }, actor);
  const before = await preference();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValueOnce(Error("down")).mockResolvedValueOnce(tags(model)),
  );
  expect((await resolveUserAiConfig(actor.id)).baseUrl).toBe(desktopOllama);
  expect(await preference()).toEqual(before);
});
it("Kayıtlı sağlayıcıdan bağımsız olarak formdaki model ve URL sınanır, tercihler değişmez", async () => {
  await updateUserAiProviderSettings({ provider: "SYSTEM" }, actor);
  const before = await preference();
  const fn = vi.fn().mockResolvedValue(Response.json({ message: { content: '{"status":"ok"}' } }));
  vi.stubGlobal("fetch", fn);
  expect(
    (await verifyUserAiProviderSettings(actor, { provider: "OLLAMA", model, baseUrl: custom }))
      .modelLabel,
  ).toBe("ollama:" + model);
  expect(fn.mock.calls[0]![0]).toBe(custom + "/api/chat");
  expect(JSON.parse(fn.mock.calls[0]![1].body).model).toBe(model);
  expect(await preference()).toEqual(before);
});
it("Kayıtlı anahtar yalnız aynı sağlayıcı ve adreste kullanılır, form anahtarı saklanmaz", async () => {
  const saved = "dummy-saved-12345",
    temporary = "dummy-form-98765";
  const cfg = { provider: "OPENAI_COMPAT", baseUrl: custom + "/v1", model: "example" };
  await updateUserAiProviderSettings({ ...cfg, apiKey: saved }, actor);
  const before = await preference();
  const fn = vi.fn(async (_url: string, _options: RequestInit) =>
    Response.json({ choices: [{ message: { content: '{"status":"ok"}' } }] }),
  );
  vi.stubGlobal("fetch", fn);
  await verifyUserAiProviderSettings(actor, cfg);
  await verifyUserAiProviderSettings(actor, { ...cfg, apiKey: temporary });
  await verifyUserAiProviderSettings(actor, { ...cfg, baseUrl: "http://localhost:12012/v1" });
  expect(fn.mock.calls.map((x) => new Headers(x[1].headers).get("Authorization"))).toEqual([
    "Bearer " + saved,
    "Bearer " + temporary,
    null,
  ]);
  expect(await preference()).toEqual(before);
});
it("Başarısız test anahtar veya sağlayıcı hata ayrıntısı döndürmez", async () => {
  const before = await preference();
  const secret = "temporary-hidden-key";
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error(secret)));
  await expect(
    verifyUserAiProviderSettings(actor, {
      provider: "OPENAI_COMPAT",
      model: "x",
      baseUrl: custom,
      apiKey: secret,
    }),
  ).rejects.toMatchObject({
    code: "AI_CONNECTION_FAILED",
    message: expect.not.stringContaining(secret),
  });
  expect(await preference()).toEqual(before);
});
it("Yanlış, boş veya geçersiz yanıt başarı sayılmaz", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ message: { content: "{}" } }))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(new Response("", { status: 404 })),
  );
  for (let i = 0; i < 3; i++)
    await expect(
      verifyUserAiProviderSettings(actor, { provider: "OLLAMA", model, baseUrl: custom }),
    ).rejects.toMatchObject({ code: "AI_CONNECTION_FAILED" });
});
