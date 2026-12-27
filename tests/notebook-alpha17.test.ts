// @vitest-environment node
import { it, expect, vi } from "vitest";
import { scopedSummary, decisionRows } from "@/server/ai/brief";
import { gaps } from "@/server/ai/coverage-check";
import { relationshipAnswer } from "@/server/ai/relations";
import { reviseOrder, numericalCheck, clarifyOrder } from "@/server/ai/follow-calculation";
import { generateGroundedNotebookResponse as generate } from "@/server/ai/provider";
import { db } from "@/server/db";
import {
  askNotebookQuestionForUser as ask,
  addPastedSourceForUser,
} from "@/features/notebook-studio/service";
import * as runtime from "@/server/ai/runtime-client";
import { POST } from "@/app/api/notebooks/ask/route";
const page = (content: string, i = 1) => ({
  content,
  refIndex: i,
  sourceId: "s" + i,
  sourceTitle: "Ders " + i,
  chunkId: "c" + i,
  pageNumber: i,
  version: "v1",
});
const doc = [
  page(
    "Isı\nNedir?\nSıcaklık farkından dolayı aktarılan enerjidir.\nÖrnek\nSıcak sudan soğuk kaba enerji aktarılır.\nNeden önemli?\nEnerjinin taşınmasını anlamayı sağlar.",
  ),
  page("Basınç\nNedir?\nBirim yüzeye dik etki eden kuvvettir.", 2),
];
const question = "Sadece basıncı tek cümlede özetle.";
const rule = page(
  "Durumlar\n402 Payment Required → Ödeme onayı alınamadı.\n403 Forbidden → Erişim izni yok.\n402 → Ödeme durumunu kontrol et.\n403 → Yetkiyi doğrula.\n5xx → Sonra tekrar dene.",
);
it("Bir konuyu seçer ve bilinmeyen konuya genel ders notlarını döndürmez", () => {
  expect(scopedSummary(doc, question)?.usedCitationIndices).toEqual([2]);
  expect(scopedSummary(doc, "Sadece fotosentezi özetle.")?.usedCitationIndices).toEqual([]);
  expect(scopedSummary(doc, "Bu dersin detaylı özetini çıkar")).toBeUndefined();
  expect(
    scopedSummary(doc, "Isı konusunu üç maddede özetle")?.answerMarkdown.split("\n"),
  ).toHaveLength(3);
  expect(scopedSummary(doc, "Basınç hariç özetle")?.usedCitationIndices).not.toContain(2);
});
it("Her kod için gerekçe ve işlem üretir, eksik satırları bildirir", () => {
  const q = "402 ve 403 için tablo oluştur.";
  const a = decisionRows([rule], q)!;
  expect(a.answerMarkdown).toMatch(/402.*Ödeme.*kontrol.*\n.*403.*izni.*Yetkiyi/);
  expect(gaps(q, a, [rule])).toEqual([]);
  expect(
    gaps(q.replace("403", "404"), decisionRows([rule], q.replace("403", "404"))!, [rule]),
  ).toContain("kodların neden ve adımları");
  expect(decisionRows([rule], "Kod 504 için ilk adım?")?.answerMarkdown).toContain(
    "Sonra tekrar dene",
  );
});
it("Aynı kavramın iki farklı uygulamasını kaynak sırasından bağımsız bağlar", () => {
  const a = page(
    "Yedekleme\nNedir?\nKayıpları önlemek için dosyaların kopyasını saklama işlemidir.\nÖrnek\nFotoğraf arşivi diske kopyalanır.",
  );
  const b = page(a.content.replace("Fotoğraf arşivi", "Müşteri listesi"), 2);
  const q = "Fotoğraf ve müşteri listesi örneklerindeki ortak ilke nedir?";
  expect(relationshipAnswer([a, b], q)?.usedCitationIndices).toHaveLength(2);
  expect(relationshipAnswer([b, a], q)).toEqual(relationshipAnswer([a, b], q));
  expect(relationshipAnswer([a, { ...b, sourceId: a.sourceId }], q)).toBeUndefined();
});
it("İki satırdan tasarruf hesaplar, uyumsuz birimi kullanmaz", () => {
  const c = page("Yol | Süre (dakika) | Mesafe (km)\nAda | 42 | 10\nYalı | 30 | 11");
  const q = "Ada ile Yalı arasında kaç dakika kazanırım?";
  expect(numericalCheck([c], q)?.answerMarkdown).toMatch(/Yalı.*12 dakika/);
  expect(numericalCheck([c], q.replace("dakika", "saat"))?.usedCitationIndices).toEqual([]);
});
it("Eksik tarifeye başka fiyat uydurmaz", () => {
  const a = numericalCheck(
    [page("Tam bilet 25 TL, indirimli bilet 14 TL.")],
    "Bu tarifede eğitmen bileti tam biletten ne kadar pahalı?",
  );
  expect(a?.answerMarkdown).toContain("eğitmen");
  expect(a?.usedCitationIndices).toEqual([]);
});
it("Adet değişiminde olumsuz ve belirsiz değerleri reddeder", () => {
  const base = "Üç çay bardağı ve dört su bardağı";
  expect(reviseOrder(base, "Peki su sayısı iki adet azalırsa?")).toContain("2 su");
  expect(reviseOrder(base, "Peki hangisi bir adet artarsa?")).toBeNull();
  expect(reviseOrder(base, "Peki su sayısı beş adet azalırsa?")).toBeNull();
  expect(numericalCheck([], clarifyOrder)?.usedCitationIndices).toEqual([]);
});
it("Özet önbelleği kullanıcı, kaynak sürümü ve konuya göre ayrılır", async () => {
  const user = await db.user.create({
    data: { name: "Pilot", email: crypto.randomUUID() + "@example.test", passwordHash: "x" },
  });
  const run = (q: string, version = "v1") =>
    generate({
      userId: user.id,
      mode: "SUMMARY",
      question: q,
      chunks: doc.map((x) => ({ ...x, version })),
    });
  try {
    const a = await run(question);
    expect(a.cacheHit).toBe(false);
    const b = await run("Sadece ısı konusunu özetle");
    expect(b.cacheHit).toBe(false);
    expect(b.answerMarkdown).not.toEqual(a.answerMarkdown);
    expect(await run(question)).toMatchObject({ cacheHit: true, answerMarkdown: a.answerMarkdown });
    expect((await run(question, "v2")).cacheHit).toBe(false);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
it("İptal edilen model çağrısı taslağı kaydetmez", async () => {
  const user = await db.user.create({
    data: { name: "Pilot", email: crypto.randomUUID() + "@example.test", passwordHash: "x" },
  });
  vi.stubEnv("LORN_NOTEBOOK_AI", "1");
  const ctl = new AbortController(),
    preview = vi.fn();
  const mock = vi.spyOn(runtime, "invokeStructuredJsonWithConfig").mockImplementation(async () => {
    ctl.abort();
    return null;
  });
  try {
    const run = () =>
      generate({
        userId: user.id,
        mode: "QA",
        question: "Kütüphane ne zaman açıldı?",
        chunks: [page("Kütüphane 2022 yılında açıldı.")],
        signal: ctl.signal,
        preview,
      });
    await expect(run()).rejects.toMatchObject({ name: "AbortError" });
    expect(preview).toHaveBeenCalledOnce();
    expect(mock).toHaveBeenCalledOnce();
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await db.user.delete({ where: { id: user.id } });
  }
});
it("Yabancı web sayfasının soru kaydetmesine izin vermez", async () => {
  const response = await POST(
    new Request("http://localhost/api/notebooks/ask", {
      method: "POST",
      headers: {
        Origin: "https://example.org",
        Host: "localhost",
        "Content-Type": "application/json",
      },
      body: "{}",
    }),
  );
  expect(response.status).toBe(403);
});
it("İşlem belleğini izin, hesap, konu ve kaynak sürümü sınırları içinde tutar", async () => {
  const actor = async () => ({
    ...(await db.user.create({
      data: { name: "Ders", email: crypto.randomUUID() + "@example.test", passwordHash: "x" },
    })),
    role: "STUDENT" as const,
  });
  const owner = await actor(),
    guest = await actor();
  try {
    const { id: notebookId } = await db.notebook.create({
      data: { title: "Bilet", visibility: "PUBLIC", ownerId: owner.id },
    });
    const { id } = await addPastedSourceForUser(
      { notebookId, title: "Geçiş", content: "Tam bilet 25 TL, öğrenci bileti 12 TL tutar." },
      owner,
    );
    const run = (question: string, user = owner, resetContext = false) =>
      ask({ notebookId, question, resetContext }, user);
    const q = "Peki öğrenci sayısı bir kişi artarsa yeni toplam kaç TL olur?";
    const first = await run("İki tam biletle üç öğrenci bileti birlikte kaç lira tutar?");
    expect(first.message.content).toContain("86 TL");
    expect((await run(q, guest)).subject).toBeNull();
    const answer = await run(q);
    expect(answer.message.content).toContain("98 TL");
    expect((await run(q)).message.content).toContain("110 TL");
    expect((await run(q, owner, true)).subject).toBeNull();
    await db.notebookSource.update({ where: { id }, data: { contentHash: "version-two" } });
    expect((await run(q)).subject).toBeNull();
    await db.notebook.update({ where: { id: notebookId }, data: { visibility: "PRIVATE" } });
    await expect(run(q, guest)).rejects.toMatchObject({ statusCode: 403 });
  } finally {
    await db.user.deleteMany({ where: { id: { in: [owner.id, guest.id] } } });
  }
});
it("Kod grubu anlamı ve genel işlem kuralı ayrı tutulur, örnek süre zorunlu sayılmaz", () => {
  const codes = [
    page(
      "502 / 504 → Ağ geçidi hatası olabilir.\n5xx → Geçici hatada tekrar dene.\nÖrneğin 504 için 8 saniye beklenebilir.",
    ),
  ];
  expect(decisionRows(codes, "504 için ilk adım nedir?")?.answerMarkdown).toMatch(
    /hatası olabilir.*tekrar dene/,
  );
  const q = "504 hatasında kesin kaç saniye beklemek zorunlu?";
  expect(decisionRows(codes, q)?.usedCitationIndices).toEqual([]);
  expect(
    decisionRows([page("504 hatasında 7 saniye beklemek zorunludur.")], q)?.answerMarkdown,
  ).toContain("7 saniye");
});
it("Bağlantı isteğinde iki tanımı yinelemeden kaynaklı açıklama yapar", () => {
  const docs = [
    page("Arama\nNedir?\nİlgili bilginin bulunup Talimat içine eklenmesi yaklaşımıdır."),
    page("Talimat\nNedir?\nGörev, bağlam ve girdilerin bütünüdür.", 2),
  ];
  const result = relationshipAnswer(docs, "Arama ile Talimat arasında bağlantı kur.");
  expect(result?.answerMarkdown).toContain("Çıkarım");
  expect(result?.answerMarkdown).not.toContain("bütünüdür");
  expect(result?.usedCitationIndices).toEqual([1, 2]);
});
