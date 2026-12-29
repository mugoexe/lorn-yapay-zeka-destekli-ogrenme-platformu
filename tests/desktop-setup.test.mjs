import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { setupServer, readSetup, setupProfile } from "../desktop/setup.mjs";

async function fixture(t, prepare = () => {}) {
  const closed = [];
  const server = await setupServer({
    html: readFileSync(new URL("../desktop/setup.html", import.meta.url), "utf8"),
    enabled: false,
    existing: true,
    prepare,
    close: (value) => closed.push(value),
  });
  t.after(() => server.stop());
  const post = (action, origin = new URL(server.url).origin) =>
    fetch(server.url + "/" + action, {
      method: "POST",
      headers: { Origin: origin, "X-Lorn-Setup": "1" },
    });
  return { closed, post, url: server.url };
}
test("Bozuk ayar kaydı sihirbazı atlamaz", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "lorn-setup-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const value of ["{", '{"schema":1,"ollama":"false"}', '{"schema":2,"ollama":false}']) {
    writeFileSync(join(dir, "desktop-setup.json"), value);
    assert.equal(readSetup(dir), null);
  }
  writeFileSync(join(dir, "desktop-setup.json"), '{"schema":1,"ollama":false}');
  assert.equal(readSetup(dir).ollama, false);
});
test("Onaydan önce başlatma ve farklı kökenden gelen işlem reddedilir", async (t) => {
  let calls = 0;
  const { post, closed } = await fixture(t, () => calls++);
  assert.equal((await post("launch")).status, 400);
  assert.equal((await post("local", "https://example.org")).status, 403);
  assert.equal((await post("cancel")).status, 204);
  assert.equal(calls, 0);
  assert.deepEqual(closed, [false]);
});
test("Yinelenen seçimler ikinci kurulum başlatmaz", async (t) => {
  const gate = Promise.withResolvers(),
    started = Promise.withResolvers();
  const { post } = await fixture(t, async () => {
    started.resolve();
    await gate.promise;
  });
  const pending = post("local");
  await started.promise;
  assert.equal((await post("ollama")).status, 409);
  gate.resolve();
  assert.equal((await pending).status, 204);
  assert.equal((await post("local")).status, 400);
});
test("Küçük pencere, geri dönme, hata sonrası tekrar deneme ve açılış", async (t) => {
  const options = [];
  const { url, closed } = await fixture(t, (value) => {
    options.push(value);
    if (options.length === 1) throw Error("test için geçici kesinti");
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 540, height: 420 } });
  await page.goto(url);
  assert.match(await page.locator("#data").innerText(), /Mevcut/);
  for (const v of [
    { width: 540, height: 420 },
    { width: 820, height: 592 },
  ]) {
    await page.setViewportSize(v);
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector("main").scrollWidth <= document.querySelector("main").clientWidth,
      ),
    );
    await page.click("#next");
    assert.equal(await page.isChecked("#ai"), false);
    await page.click("#back");
  }
  await page.click("#next");
  await page.check("#ai");
  await page.click("#next");
  await page.getByRole("alert").waitFor();
  assert.deepEqual(closed, []);
  await page.click("#next");
  await page.locator("#ready").waitFor();
  await page.click("#next");
  await page.waitForLoadState("networkidle");
  assert.deepEqual(options, [true, true]);
  assert.deepEqual(closed, [true]);
});

test("WebView2 kapanırken kilitli profil korunur ve sonraki kurulum aynı dizini kullanır", (t) => {
  const data = mkdtempSync(join(tmpdir(), "lorn-profile-"));
  t.after(() => rmSync(data, { recursive: true, force: true }));
  const win = setupProfile(data, "win32");
  const file = join(win.dir, "DIPS");
  writeFileSync(file, "locked");
  win.dispose();
  assert.equal(readFileSync(file, "utf8"), "locked");
  assert.equal(setupProfile(data, "win32").dir, win.dir);
  assert.notEqual(win.dir, join(data, "tauri-profile"));
  for (const os of ["darwin", "linux"]) {
    const tmp = setupProfile(data, os);
    assert(existsSync(tmp.dir));
    tmp.dispose();
    assert(!existsSync(tmp.dir));
  }
});
