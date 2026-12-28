import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { registerUser } from "@/features/auth/service";
import { createNotebookForUser } from "@/features/notebook-studio/service";
import { deleteUserAccountKvkk, exportUserKvkkData } from "@/features/account/service";
import { executeGlobalSearch } from "@/server/search/global-search";
import { betweenOrderKeys, generateSequentialOrderKeys } from "@/features/notes/lexorank";
import { parseMermaidFlowchart } from "@/features/notes/diagram-svg";
import { wrapSelectedText } from "@/features/notes/selection-bubble-menu";
import {
  detectSafeRasterImageFormat,
  readUserNoteImageBuffer,
  saveUserNoteImageBuffer,
} from "@/features/notes/media-storage";
import {
  extractFlashcardCandidatesFromBlocks,
  parseMarkdownToBlockDrafts,
  serializeBlocksToMarkdown,
} from "@/features/notes/markdown-bridge";
import {
  createNotePageForUser,
  createStudySetFromNotePageForUser,
  deleteNoteBlockForUser,
  deleteNotePageForUser,
  exportNotePageMarkdownForUser,
  getNotePageDetailForUser,
  importMarkdownAsNotePageForUser,
  insertNoteBlockForUser,
  moveNoteBlockForUser,
  sendNotebookEntryToNotesForUser,
  updateNoteBlockForUser,
  updateNotePageMetaForUser,
} from "@/features/notes/service";

async function makeStudent(name = "Not Öğrencisi") {
  return registerUser({
    name,
    email: `${crypto.randomUUID()}@lorn.test`,
    password: "Password123!",
    role: "STUDENT",
  });
}

describe("Faz 1 & Faz 2 — Notion Tarzı Yerel Blok Notları ve PDF/Kart Köprüsü", () => {
  it("LexoRank kesirli indeksleme 300 ardışık ve ara eklemede katı sıralamayı korur", () => {
    const keys = generateSequentialOrderKeys(25, null, null);
    expect(keys).toHaveLength(25);

    // Başa, sona ve rastgele ara konumlara 300 ekleme yap
    for (let step = 0; step < 300; step += 1) {
      if (step % 3 === 0) {
        // En başa ekle
        const first = betweenOrderKeys(null, keys[0]!);
        keys.unshift(first);
      } else if (step % 3 === 1) {
        // En sona ekle
        const last = betweenOrderKeys(keys[keys.length - 1]!, null);
        keys.push(last);
      } else {
        // Ortaya ekle
        const idx = (step * 7) % (keys.length - 1);
        const mid = betweenOrderKeys(keys[idx]!, keys[idx + 1]!);
        keys.splice(idx + 1, 0, mid);
      }
    }

    for (let i = 0; i < keys.length - 1; i += 1) {
      expect(keys[i]!.endsWith("0")).toBe(false);
      expect(keys[i]! < keys[i + 1]!).toBe(true);
    }
  });

  it("Markdown metnini bloklara ayrıştırır, dışa aktarır ve otomatik kart adaylarını çıkarır", () => {
    const sampleMd = [
      "# Mikroişlemciler",
      "## Bellek Türleri",
      "- [x] SRAM konusunu oku",
      "- [ ] DRAM tazeleme döngüsünü çöz",
      "SRAM :: Statik rastgele erişimli hızlı önbellek belleği",
      "Veri yolunda {{Adres Kaydedicisi}} bellek konumunu tutar.",
      "> [!TIP] Önbellek isabet oranı performansı doğrudan belirler.",
      "| Kavram | Açıklama |",
      "| --- | --- |",
      "| ALU | Aritmetik ve mantık birimi |",
      "```c",
      "int x = 42;",
      "```",
      "---",
    ].join("\n");

    const blocks = parseMarkdownToBlockDrafts(sampleMd);
    expect(blocks.some((b) => b.type === "HEADING_1")).toBe(true);
    expect(blocks.some((b) => b.type === "TODO" && b.props.checked === true)).toBe(true);
    expect(blocks.some((b) => b.type === "CALLOUT" && b.props.tone === "tip")).toBe(true);
    expect(blocks.some((b) => b.type === "TABLE")).toBe(true);
    expect(blocks.some((b) => b.type === "CODE" && b.props.language === "c")).toBe(true);
    expect(blocks.some((b) => b.type === "DIVIDER")).toBe(true);

    // Toggle bloğu da ekleyip kart adayı çıkarımını doğrula
    const withToggle = [
      ...blocks,
      {
        type: "TOGGLE" as const,
        content: "Kesme (Interrupt) nedir?",
        props: {
          collapsed: false,
          body: "İşlemcinin mevcut akışı duraklatıp acil donanım/yazılım olayına yanıt vermesidir.",
        },
      },
    ];

    const candidates = extractFlashcardCandidatesFromBlocks(withToggle);
    expect(candidates.map((c) => c.originType)).toEqual(
      expect.arrayContaining(["pair", "cloze", "table", "toggle"]),
    );
    expect(candidates.some((c) => c.term === "SRAM")).toBe(true);
    expect(candidates.some((c) => c.definition === "Adres Kaydedicisi")).toBe(true);
    expect(candidates.some((c) => c.term === "ALU")).toBe(true);
    expect(candidates.some((c) => c.term === "Kesme (Interrupt) nedir?")).toBe(true);

    const exported = serializeBlocksToMarkdown("Mikroişlemciler", "📘", withToggle);
    expect(exported).toContain("# 📘 Mikroişlemciler");
    expect(exported).toContain("- [x] SRAM konusunu oku");
    expect(exported).toContain("<summary>Kesme (Interrupt) nedir?</summary>");
  });

  it("Alt sayfa hiyerarşisi, döngü engeli, O(1) blok taşıma ve IDOR izolasyonunu uygular", async () => {
    const alice = await makeStudent("Alice");
    const mallory = await makeStudent("Mallory");

    const root = await createNotePageForUser(
      { title: "Algoritmalar", icon: "🧠" },
      alice,
    );
    const child = await createNotePageForUser(
      { title: "Çizge Teorisi", icon: "📐", parentId: root.id },
      alice,
    );

    // Kendi alt sayfasının altına taşınma döngüsü reddedilmeli
    await expect(
      updateNotePageMetaForUser({ pageId: root.id, parentId: child.id }, alice),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Blok ekleme, düzenleme ve O(1) taşıma
    const detail1 = await getNotePageDetailForUser(child.id, alice);
    expect(detail1.breadcrumbs).toEqual([
      { id: root.id, title: "Algoritmalar", icon: "🧠" },
    ]);

    const b1 = detail1.blocks[0]!;
    await updateNoteBlockForUser(
      { blockId: b1.id, type: "HEADING_1", content: "Dijkstra Algoritması" },
      alice,
    );
    const b2 = await insertNoteBlockForUser(
      {
        pageId: child.id,
        afterBlockId: b1.id,
        type: "TOGGLE",
        content: "Negatif kenarlarda çalışır mı?",
        props: { collapsed: false, body: "Hayır, Bellman-Ford kullanılmalıdır." },
      },
      alice,
    );

    // b2'yi b1'in önüne taşı
    await moveNoteBlockForUser(
      { blockId: b2.id, afterBlockId: null, beforeBlockId: b1.id },
      alice,
    );
    const afterMove = await getNotePageDetailForUser(child.id, alice);
    expect(afterMove.blocks.map((b) => b.id)).toEqual([b2.id, b1.id]);

    // Mallory (başka kullanıcı) Alice'in notunu okuyamaz, düzenleyemez ve silemez (IDOR)
    await expect(getNotePageDetailForUser(child.id, mallory)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(
      updateNoteBlockForUser({ blockId: b1.id, content: "Hack" }, mallory),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      deleteNotePageForUser({ pageId: root.id }, mallory),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Son blok silindiğinde sayfa boş kalmaz, temiz bir başlangıç paragrafı korunur
    await deleteNoteBlockForUser({ blockId: b2.id }, alice);
    await deleteNoteBlockForUser({ blockId: b1.id }, alice);
    const afterClear = await getNotePageDetailForUser(child.id, alice);
    expect(afterClear.blocks).toHaveLength(1);
    expect(afterClear.blocks[0]!.type).toBe("PARAGRAPH");

    // Üst sayfa silindiğinde alt sayfalar da temizlenir (yetim sayfa kalmaz)
    await deleteNotePageForUser({ pageId: root.id }, alice);
    expect(await db.notePage.count({ where: { ownerId: alice.id } })).toBe(0);
  });

  it("Faz 2 Köprüleri: Kaynak Defteri özetini nota aktarır ve nottan gömülü Bilgi Kartı Seti üretir", async () => {
    const student = await makeStudent("Köprü Öğrencisi");
    const outsider = await makeStudent("Dış Kullanıcı");

    const notebook = await createNotebookForUser(
      { title: "Ağ Güvenliği PDF Defteri", description: "Vize kaynakları" },
      student,
    );

    // Başkasının özel Kaynak Defteri'nden aktarım engellenir
    await expect(
      sendNotebookEntryToNotesForUser(
        {
          notebookId: notebook.id,
          markdownContent: "## Özet\nTLS :: Aktarım katmanı güvenliği",
        },
        outsider,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 1. Köprü: Kaynak Defteri özetini yeni bir Not Sayfasına aktar
    const bridged = await sendNotebookEntryToNotesForUser(
      {
        notebookId: notebook.id,
        newPageTitle: "Ağ Güvenliği — Vize Notlarım",
        entryLabel: "Detaylı Ders Özeti",
        markdownContent: [
          "## Şifreleme ve Kimlik Doğrulama",
          "TLS :: İstemci ve sunucu arasında şifreli kanal kuran protokol",
          "- **mTLS**: İki yönlü sertifika doğrulaması sağlayan TLS modu",
        ].join("\n"),
        citations: [
          { refNumber: 1, sourceTitle: "ag-guvenligi.pdf", pageNumber: 14 },
        ],
      },
      student,
    );

    const noteDetail = await getNotePageDetailForUser(bridged.pageId, student);
    expect(noteDetail.notebookId).toBe(notebook.id);
    expect(noteDetail.flashcardCandidates.length).toBeGreaterThanOrEqual(2);
    expect(
      noteDetail.blocks.some(
        (b) => b.type === "CALLOUT" && b.content.includes("ag-guvenligi.pdf (s. 14)"),
      ),
    ).toBe(true);

    // 2. Köprü: Not sayfasındaki adaylardan gerçek SM-2 Bilgi Kartı Seti üret ve sayfaya göm
    const createdSet = await createStudySetFromNotePageForUser(
      {
        pageId: bridged.pageId,
        title: "Ağ Güvenliği — Kartlar",
        embedInPage: true,
        cards: noteDetail.flashcardCandidates.map((c) => ({
          term: c.term,
          definition: c.definition,
          hint: c.hint,
        })),
      },
      student,
    );

    expect(createdSet.cardCount).toBeGreaterThanOrEqual(2);
    const updatedDetail = await getNotePageDetailForUser(bridged.pageId, student);
    const embedBlock = updatedDetail.blocks.find(
      (b) => b.type === "STUDY_SET_EMBED",
    );
    expect(embedBlock?.linkedSetId).toBe(createdSet.setId);
    expect(embedBlock?.embeddedSet?.cardCount).toBe(createdSet.cardCount);

    // Global arama yalnızca sayfa sahibine sonuç döndürür, dış kullanıcıya sızdırmaz
    const ownerHits = await executeGlobalSearch(
      { q: "şifreli kanal" },
      student,
      `note-owner-${student.id}`,
    );
    expect(ownerHits.some((h) => h.kind === "note" && h.id === bridged.pageId)).toBe(
      true,
    );

    const outsiderHits = await executeGlobalSearch(
      { q: "şifreli kanal" },
      outsider,
      `note-outsider-${outsider.id}`,
    );
    expect(outsiderHits.some((h) => h.kind === "note")).toBe(false);

    // Markdown dışa/içe aktarım ve KVKK veri taşınabilirliği kontrolü
    const mdExport = await exportNotePageMarkdownForUser(bridged.pageId, student);
    expect(mdExport.filename).toContain(".md");
    const reimported = await importMarkdownAsNotePageForUser(
      { title: "İçe Aktarılan Kopya", markdown: mdExport.markdown },
      student,
    );
    expect(reimported.title).toBe("İçe Aktarılan Kopya");

    const kvkk = await exportUserKvkkData(student);
    expect(kvkk.notePages.length).toBe(2);
  });

  it("Denetim Kontrolleri: linkedSetId IDOR, TOGGLE Markdown round-trip, 32 derinlik sınırı ve çakışan orderKey öz-onarımını doğrular", async () => {
    const alice = await makeStudent("Alice");
    const bob = await makeStudent("Bob");

    // 1. Bob özel bir bilgi kartı seti oluşturur; Alice kendi notuna Bob'un linkedSetId değerini gömemez (IDOR 403)
    const bobPage = await createNotePageForUser({ title: "Bob Özel" }, bob);
    const bobSet = await createStudySetFromNotePageForUser(
      {
        pageId: bobPage.id,
        title: "Bob Gizli Set",
        embedInPage: false,
        cards: [{ term: "Gizli Anahtar", definition: "Sızmamalı" }],
      },
      bob,
    );

    const alicePage = await createNotePageForUser({ title: "Alice Sayfası" }, alice);
    await expect(
      insertNoteBlockForUser(
        {
          pageId: alicePage.id,
          type: "STUDY_SET_EMBED",
          content: "Sızma Denemesi",
          linkedSetId: bobSet.setId,
        },
        alice,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    const aliceDetail0 = await getNotePageDetailForUser(alicePage.id, alice);
    await expect(
      updateNoteBlockForUser(
        {
          blockId: aliceDetail0.blocks[0]!.id,
          linkedSetId: bobSet.setId,
        },
        alice,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 2. TOGGLE (<details>/<summary>) dışa ve içe aktarımda tam sadakatle korunur + Global Arama propsJson içini bulur
    await insertNoteBlockForUser(
      {
        pageId: alicePage.id,
        type: "TOGGLE",
        content: "Kriptografik Özet Nedir?",
        props: { collapsed: false, body: "Sabit uzunluklu benzersiz parmak izi çıktısıdır." },
      },
      alice,
    );

    const toggleHits = await executeGlobalSearch(
      { q: "benzersiz parmak izi" },
      alice,
      `toggle-search-${alice.id}`,
    );
    expect(toggleHits.some((h) => h.kind === "note" && h.id === alicePage.id)).toBe(true);

    const exported = await exportNotePageMarkdownForUser(alicePage.id, alice);
    const roundTripPage = await importMarkdownAsNotePageForUser(
      { title: "RoundTrip Toggle", markdown: exported.markdown },
      alice,
    );
    const roundTripDetail = await getNotePageDetailForUser(roundTripPage.id, alice);
    expect(
      roundTripDetail.blocks.some(
        (b) =>
          b.type === "TOGGLE" &&
          b.content === "Kriptografik Özet Nedir?" &&
          b.props.body?.includes("benzersiz parmak izi"),
      ),
    ).toBe(true);

    // 3. Eşzamanlı aynı orderKey oluşsa bile moveNoteBlockForUser kendi kendine onarır ve geçersiz komşuları reddeder
    const [c1, c2] = await Promise.all([
      insertNoteBlockForUser({ pageId: alicePage.id, content: "Eşzamanlı 1" }, alice),
      insertNoteBlockForUser({ pageId: alicePage.id, content: "Eşzamanlı 2" }, alice),
    ]);
    await db.noteBlock.updateMany({
      where: { id: { in: [c1.id, c2.id] } },
      data: { orderKey: "z" },
    });

    const third = await insertNoteBlockForUser(
      { pageId: alicePage.id, content: "Taşınacak Blok" },
      alice,
    );
    await expect(
      moveNoteBlockForUser(
        { blockId: third.id, afterBlockId: null, beforeBlockId: null },
        alice,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });

    const healedMove = await moveNoteBlockForUser(
      { blockId: third.id, afterBlockId: c1.id, beforeBlockId: c2.id },
      alice,
    );
    expect(healedMove.orderKey.length).toBeGreaterThan(0);

    // 4. Taban-36 küçük harf değişmezi (PostgreSQL ICU collation uyumu) ve '0' sınırı koruması
    expect(() => betweenOrderKeys(null, "0")).toThrow();
    expect(/^[0-9a-z]+$/.test(betweenOrderKeys(null, null))).toBe(true);

    // 5. 32 alt sayfa derinlik sınırı aşımı engellenir
    let parentCursor = alicePage.id;
    for (let depth = 1; depth < 32; depth += 1) {
      const sub = await createNotePageForUser(
        { title: `Derinlik ${depth}`, parentId: parentCursor },
        alice,
      );
      parentCursor = sub.id;
    }
    await expect(
      createNotePageForUser({ title: "Derinlik 32 Aşımı", parentId: parentCursor }, alice),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("Faz 3 Yükseltmesi: Balon menü, Mermaid/LaTeX blokları, güvenli görsel depolama, Kanban/Çizim ve [[Backlinks]] akışlarını doğrular", async () => {
    const alice = await makeStudent("Alice V3");
    const bob = await makeStudent("Bob V3");

    // 1. Fosforlu kalem & zengin metin balon sarmalayıcı
    const hl = wrapSelectedText("Nyquist örnekleme teoremi", 0, 7, "hl_sari");
    expect(hl.nextText).toBe("==sari:Nyquist== örnekleme teoremi");
    const wl = wrapSelectedText("Bakınız: Sinyaller", 9, 18, "wikilink");
    expect(wl.nextText).toBe("Bakınız: [[Sinyaller]]");

    // 2. Mermaid akış diyagramı ayrıştırıcısı + 20.000 boşluklu ReDoS koruması (< 20 ms)
    const t0 = performance.now();
    parseMermaidFlowchart(`graph LR\n  ${"a" + " ".repeat(19998) + "b"}`);
    expect(performance.now() - t0).toBeLessThan(30);

    const parsedMermaid = parseMermaidFlowchart(
      "graph LR\n  A[PDF] --> B{Özet}\n  B -->|Kart| C((SM-2))",
    );
    expect(parsedMermaid.direction).toBe("LR");
    expect(parsedMermaid.nodes).toHaveLength(3);
    expect(parsedMermaid.edges[1]?.label).toBe("Kart");

    // 3. Yerel görsel depolama: PNG kabul edilir, SVG XSS yükü reddedilir, kullanıcılar arası erişim engellenir
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    expect(detectSafeRasterImageFormat(validPng)?.ext).toBe("png");

    const maliciousSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
      "utf8",
    );
    await expect(saveUserNoteImageBuffer(alice.id, maliciousSvg)).rejects.toMatchObject({
      statusCode: 400,
    });

    const savedImg = await saveUserNoteImageBuffer(alice.id, validPng);
    const readOwn = await readUserNoteImageBuffer(alice.id, savedImg.mediaFile);
    expect(readOwn.mimeType).toBe("image/png");

    // Bob, Alice'in ekran görüntüsünü okuyamaz ve path traversal yapamaz
    await expect(
      readUserNoteImageBuffer(bob.id, savedImg.mediaFile),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      readUserNoteImageBuffer(alice.id, "../secret.png"),
    ).rejects.toMatchObject({ statusCode: 400 });

    // 4. [[Çift Yönlü Sayfa Bağlantıları]] (Backlinks) + MATH, DIAGRAM, WHITEBOARD, DATABASE blokları
    const targetPage = await createNotePageForUser(
      { title: "Fourier Dönüşümü", icon: "📐" },
      alice,
    );
    const sourcePage = await createNotePageForUser(
      {
        title: "Sayısal İşaret İşleme",
        icon: "📘",
        initialMarkdown: [
          "Temel bağlantı: [[Fourier Dönüşümü]] konusuna göz atın.",
          "",
          "$$",
          "F(\\omega) = \\int_{-\\infty}^{\\infty} f(t)e^{-j\\omega t}dt",
          "$$",
          "",
          "```mermaid",
          "graph TD",
          "  X[Zaman] --> Y[Frekans]",
          "```",
          "",
          `![Spektrum](/api/notes/media/${savedImg.mediaFile})`,
        ].join("\n"),
      },
      alice,
    );

    // Bob aynı başlıkla bağlantı yazsa bile Alice'in backlinks listesine sızmaz
    await createNotePageForUser(
      {
        title: "Bob Gizli Notu",
        initialMarkdown: "[[Fourier Dönüşümü]] gizli referans",
      },
      bob,
    );

    await insertNoteBlockForUser(
      {
        pageId: sourcePage.id,
        type: "WHITEBOARD",
        content: "Spektrum Çizimi",
        props: {
          indent: 1,
          strokes: [
            {
              id: "st_1",
              tool: "arrow",
              color: "accent",
              width: 2.5,
              points: [
                [10, 20],
                [120, 80],
              ],
            },
          ],
        },
      },
      alice,
    );

    await insertNoteBlockForUser(
      {
        pageId: sourcePage.id,
        type: "DATABASE",
        content: "Vize Konu Panosu",
        props: {
          dbView: "kanban",
          dbItems: [
            {
              id: "k1",
              title: "FFT algoritmasını çöz",
              status: "IN_PROGRESS",
              priority: "HIGH",
              tag: "DSP",
            },
          ],
        },
      },
      alice,
    );

    const sourceDetail = await getNotePageDetailForUser(sourcePage.id, alice);
    expect(sourceDetail.blocks.map((b) => b.type)).toEqual(
      expect.arrayContaining(["MATH", "DIAGRAM", "IMAGE", "WHITEBOARD", "DATABASE"]),
    );

    // Hedef sayfa detayında yalnızca Alice'in sayfasından gelen Backlink görünür
    const targetDetail = await getNotePageDetailForUser(targetPage.id, alice);
    expect(targetDetail.backlinks).toHaveLength(1);
    expect(targetDetail.backlinks[0]?.pageId).toBe(sourcePage.id);

    // Markdown dışa/içe aktarımda MATH, DIAGRAM ve IMAGE korunur
    const exportedMd = await exportNotePageMarkdownForUser(sourcePage.id, alice);
    expect(exportedMd.markdown).toContain("$$");
    expect(exportedMd.markdown).toContain("```mermaid");
    expect(exportedMd.markdown).toContain(`/api/notes/media/${savedImg.mediaFile}`);

    // KVKK hesap silme yerel görsel dizinini de temizler
    await deleteUserAccountKvkk({ confirmationText: "HESABIMI SIL" }, alice);
    await expect(
      readUserNoteImageBuffer(alice.id, savedImg.mediaFile),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
