// ============================================================================
// LORN v3.0 — PWA Statik Önbellek ve Otomatik Güncelleme Service Worker
// ============================================================================

const CACHE_VERSION = "lorn-pwa-v3-paper-1";
const STATIC_PRECACHE_URLS = ["/icons/lorn-icon.svg?v=paper-1", "/manifest.webmanifest?v=paper-1"];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>LORN — Bağlantı Bekleniyor</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #F2EFE9; color: #292A28; font-family: system-ui, sans-serif; padding: 24px; text-align: center; }
    .card { max-width: 420px; background: #FAF8F4; border: 1px solid #DDD8CF; border-radius: 16px; padding: 28px; }
    h1 { margin: 0 0 10px; font-size: 20px; }
    p { margin: 0 0 18px; font-size: 14px; color: #656159; line-height: 1.5; }
    button { background: #335750; color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 700; cursor: pointer; }
  </style>
  <script>
    try {
      if (["paper-dark","slate","midnight"].includes(localStorage.getItem("lorn-theme")))
        document.documentElement.classList.add("dark");
    } catch {}
  </script>
  <style>
    .dark body { background:#1D1E1C; color:#EEEAE0 }
    .dark .card { background:#282A26; border-color:#474A42 }
    .dark p { color:#BBB7AC }
    .dark button { background:#A0C7B4; color:#172B23 }
  </style>
</head>
<body>
  <div class="card">
    <h1>LORN Sunucusuna Ulaşılamıyor</h1>
    <p>İnternet veya yerel sunucu bağlantınız kesilmiş görünüyor. Bağlantı geldiğinde kaldığınız yerden devam edebilirsiniz.</p>
    <button onclick="location.reload()">Yeniden Dene</button>
  </div>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(STATIC_PRECACHE_URLS))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("lorn-pwa-") && key !== CACHE_VERSION)
            .map((oldKey) => caches.delete(oldKey)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Güvenlik: API, Auth ve oturum gerektiren dinamik verileri asla önbelleğe alma
  if (url.pathname.startsWith("/api/")) return;

  // Statik derleme varlıkları ve ikonlar: Cache-First
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(req, { cacheName: CACHE_VERSION }).then(
        (cached) =>
          cached ||
          fetch(req).then((networkRes) => {
            if (networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
            }
            return networkRes;
          }),
      ),
    );
    return;
  }

  // Sayfa gezintileri: Oturum gizliliğini korumak için doğrudan ağdan getir, yalnızca ağ çökerse çevrimdışı kabuğu göster
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE_FALLBACK_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          }),
      ),
    );
  }
});
