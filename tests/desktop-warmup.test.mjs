import { test } from "node:test";
import assert from "node:assert/strict";
import { warmSearch } from "../desktop/warmup.mjs";

test("Ollama henüz başlamadıysa tekrar dener ve yalnız sabit yerel metni kullanır", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "http://127.0.0.1:11439/api/embed");
    assert.equal(opts.redirect, "error");
    assert.deepEqual(JSON.parse(opts.body), {
      model: "embeddinggemma:latest",
      input: ["task: search result | query: ders"],
      keep_alive: "10m",
    });
    if (request.mock.callCount() === 0)
      throw new Error("starting", { cause: { code: "ECONNREFUSED" } });
    return Response.json({ embeddings: [[1, 0]] });
  });
  assert.equal(await warmSearch(new AbortController().signal), true);
  assert.equal(request.mock.callCount(), 2);
});
test("eksik model için indirme veya tekrar yok", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 404 }));
  assert.equal(await warmSearch(new AbortController().signal), false);
  assert.equal(request.mock.callCount(), 1);
});
test("uygulama kapanmışsa istek yok", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  assert.equal(await warmSearch(AbortSignal.abort()), false);
  assert.equal(request.mock.callCount(), 0);
});
