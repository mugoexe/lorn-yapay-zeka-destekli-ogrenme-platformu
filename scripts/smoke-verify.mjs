#!/usr/bin/env node
// ============================================================================
// LORN — Canlı Sunucu ve Standalone Üretim Duman Testi (Smoke Test)
// Kullanım: LORN_SMOKE_URL="https://lorn.alanadiniz.edu.tr" npm run smoke:verify
// ============================================================================

const baseUrl = (process.env.LORN_SMOKE_URL ?? "http://127.0.0.1:3100").replace(/\/+$/, "");

function assertCondition(cond, message) {
  if (!cond) {
    throw new Error(`[SMOKE HATASI] ${message}`);
  }
}

async function runSmokeChecks() {
  console.log(`[LORN Smoke] Hedef adres doğrulanıyor: ${baseUrl}`);

  // 1. Sağlık uç noktası ve HTTP güvenlik başlıkları
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assertCondition(healthRes.status === 200, `/api/health 200 yerine ${healthRes.status} döndürdü.`);
  const healthJson = await healthRes.json();
  assertCondition(healthJson.status === "ok", `/api/health status alanı 'ok' değil.`);
  assertCondition(healthJson.database === "connected", `Veritabanı bağlantısı aktif değil.`);

  const requiredHeaders = [
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
  ];
  for (const h of requiredHeaders) {
    assertCondition(
      Boolean(healthRes.headers.get(h)),
      `Zorunlu güvenlik başlığı eksik: ${h}`,
    );
  }
  console.log("  ✓ /api/health (veritabanı bağlı + tüm CSP/HSTS güvenlik başlıkları aktif)");

  // 2. Temel uygulama sayfaları (200 OK ve Türkçe koyu tema kabuğu)
  for (const route of ["/library", "/login", "/register", "/notebooks", "/games"]) {
    const res = await fetch(`${baseUrl}${route}`);
    assertCondition(res.status === 200, `${route} sayfası ${res.status} döndürdü.`);
    const html = await res.text();
    assertCondition(html.includes('lang="tr"'), `${route} Türkçe dil niteliği içermiyor.`);
    console.log(`  ✓ ${route} (200 OK)`);
  }

  // 3. Özel 404 kurtarma ekranı
  const notFoundRes = await fetch(`${baseUrl}/bu-rota-mevcut-degil-404-kontrol`);
  assertCondition(notFoundRes.status === 404, `Bilinmeyen rota 404 yerine ${notFoundRes.status} döndürdü.`);
  const notFoundHtml = await notFoundRes.text();
  assertCondition(
    notFoundHtml.includes("404"),
    "Özel Türkçe 404 kurtarma sayfası içeriği bulunamadı.",
  );
  console.log("  ✓ Özel Türkçe 404 (not-found.tsx) ekranı doğrulandı");

  // 4. Oturumsuz KVKK dışa aktarım koruması (401)
  const unauthExport = await fetch(`${baseUrl}/api/account/export`);
  assertCondition(
    unauthExport.status === 401,
    `Oturumsuz /api/account/export 401 yerine ${unauthExport.status} döndürdü.`,
  );
  console.log("  ✓ Yetkisiz API koruması (/api/account/export -> 401) doğrulandı");

  console.log("[LORN Smoke] Tüm canlı sistem kontrolleri %100 başarıyla tamamlandı!");
}

runSmokeChecks().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

