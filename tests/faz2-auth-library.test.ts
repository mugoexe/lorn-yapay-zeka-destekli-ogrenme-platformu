import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { authenticateCredentials } from "@/server/auth";
import { AppError } from "@/server/auth/guards";
import { resetRateLimitsForTests } from "@/server/security/rate-limit";
import { registerUser } from "@/features/auth/service";
import {
  createFolderForUser,
  getLibraryViewData,
  toggleFolderPinForUser,
  updateFolderForUser,
} from "@/features/library/service";
import {
  createStudySetForUser,
  deleteStudySetForUser,
  getStudySetDetailForActor,
  updateStudySetForUser,
} from "@/features/sets/service";
import { parseBulkCards } from "@/features/sets/bulk-import";
import { executeGlobalSearch } from "@/server/search/global-search";

describe("Faz 2 — Kimlik Doğrulama, RBAC/IDOR, Kütüphane CRUD, CSV İçe Aktarma ve Arama", () => {
  const runTag = `${Date.now()}`;
  const aliceEmail = `alice-${runTag}@lorn.test`;
  const bobEmail = `bob-${runTag}@lorn.test`;

  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("CSV, sekme (TAB) ve tire ayrımlı metinleri toplu kart listesine ayrıştırır", () => {
    const csvSample = [
      "terim,tanım",
      '"Accuracy","(TP + TN) / Toplam, genel doğruluk","Temel metrik"',
      "Precision\tTP / (TP + FP)",
      "Recall - TP / (TP + FN)",
      "hatalı_tek_sutun_satiri",
    ].join("\n");

    const result = parseBulkCards({ rawText: csvSample, delimiter: "auto" });
    expect(result.cards).toHaveLength(3);
    expect(result.cards[0]?.term).toBe("Accuracy");
    expect(result.cards[0]?.definition).toContain("(TP + TN)");
    expect(result.cards[0]?.hint).toBe("Temel metrik");
    expect(result.cards[1]?.term).toBe("Precision");
    expect(result.cards[2]?.term).toBe("Recall");
    expect(result.skippedLines).toEqual([5]);
  });

  it("kullanıcı kaydı, bcrypt doğrulaması ve ardışık 5 hatalı girişte hesap kilitlemeyi uygular", async () => {
    const alice = await registerUser({
      name: "Alice Öğrenci",
      email: aliceEmail,
      password: "Password123!",
      role: "STUDENT",
    });

    expect(alice.email).toBe(aliceEmail);
    expect(alice.role).toBe("STUDENT");

    // ADMIN olarak kendi kendine kayıt olma girişimi .strict()/enum tarafından reddedilmeli
    await expect(
      registerUser({
        name: "Yetkisiz Admin",
        email: `evil-${runTag}@lorn.test`,
        password: "Password123!",
        role: "ADMIN",
      }),
    ).rejects.toBeInstanceOf(AppError);

    const loggedIn = await authenticateCredentials({
      email: aliceEmail,
      password: "Password123!",
    });
    expect(loggedIn?.id).toBe(alice.id);

    // 5 ardışık yanlış şifre denemesi hesabı kilitlemeli
    for (let i = 0; i < 5; i += 1) {
      const bad = await authenticateCredentials({
        email: aliceEmail,
        password: "WrongPassword99",
      });
      expect(bad).toBeNull();
    }

    await expect(
      authenticateCredentials({
        email: aliceEmail,
        password: "Password123!",
      }),
    ).rejects.toThrow("ACCOUNT_LOCKED");
  });

  it("klasör sabitleme, set/kart CRUD, global arama ve PRIVATE kaynaklarda sıkı IDOR engeli sağlar", async () => {
    const aliceRecord = await db.user.findUniqueOrThrow({ where: { email: aliceEmail } });
    const alice = {
      id: aliceRecord.id,
      name: aliceRecord.name,
      email: aliceRecord.email,
      role: "STUDENT" as const,
    };

    const bob = await registerUser({
      name: "Bob Öğrenci",
      email: bobEmail,
      password: "Password123!",
      role: "STUDENT",
    });

    // Alice klasör oluşturur ve sabitler
    const folder = await createFolderForUser(
      { name: "Otomasyon Ders Notları", description: "Özel klasör", isPinned: false },
      alice,
    );
    expect(folder.isPinned).toBe(false);

    const pinned = await toggleFolderPinForUser({ id: folder.id, isPinned: true }, alice);
    expect(pinned.isPinned).toBe(true);

    // Bob, Alice'in klasörünü düzenleyemez (IDOR -> 403)
    await expect(
      updateFolderForUser({ id: folder.id, name: "Hack", description: "" }, bob),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Alice PRIVATE bir bilgi kartı seti oluşturur
    const privateSet = await createStudySetForUser(
      {
        title: `Alice Gizli PLC Seti ${runTag}`,
        description: "Sadece Alice görebilir",
        visibility: "PRIVATE",
        folderId: folder.id,
        classId: null,
        cards: [
          { term: "PLC", definition: "Programlanabilir Mantıksal Denetleyici", hint: "Otomasyon" },
          { term: "SCADA", definition: "Denetleyici Kontrol ve Veri Toplama", hint: "" },
        ],
      },
      alice,
    );

    // Bob, Alice'in PRIVATE setini okuyamaz, düzenleyemez ve silemez (IDOR -> 403)
    await expect(getStudySetDetailForActor(privateSet.id, bob)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(
      updateStudySetForUser(
        {
          id: privateSet.id,
          title: "Ele Geçirildi",
          description: "",
          visibility: "PUBLIC",
          folderId: null,
          classId: null,
          cards: [{ term: "X", definition: "Y", hint: "" }],
        },
        bob,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(deleteStudySetForUser({ id: privateSet.id }, bob)).rejects.toMatchObject({
      statusCode: 403,
    });

    // Global aramada Alice kendi gizli setini bulur, Bob ise bulamaz (veri sızıntısı sıfır)
    const aliceHits = await executeGlobalSearch({ q: `PLC Seti ${runTag}` }, alice);
    expect(aliceHits.some((h) => h.id === privateSet.id)).toBe(true);

    const bobHits = await executeGlobalSearch({ q: `PLC Seti ${runTag}` }, bob);
    expect(bobHits.some((h) => h.id === privateSet.id)).toBe(false);

    // Alice setini güncelleyip kart ekleyebilir
    await updateStudySetForUser(
      {
        id: privateSet.id,
        title: `Alice Güncel PLC Seti ${runTag}`,
        description: "3 kartlı",
        visibility: "PRIVATE",
        folderId: folder.id,
        classId: null,
        cards: [
          { term: "PLC", definition: "Programlanabilir Mantıksal Denetleyici", hint: "" },
          { term: "SCADA", definition: "Denetleyici Kontrol ve Veri Toplama", hint: "" },
          { term: "HMI", definition: "İnsan Makine Arayüzü", hint: "Operatör paneli" },
        ],
      },
      alice,
    );

    const detail = await getStudySetDetailForActor(privateSet.id, alice);
    expect(detail.cards).toHaveLength(3);
    expect(detail.cards[2]?.term).toBe("HMI");

    // Kütüphane görünümü sayfalanmış özet veriyi getirir
    const lib = await getLibraryViewData({ tab: "flashcards", q: "Güncel PLC", sort: "recent" }, alice);
    expect(lib.sets.some((s) => s.id === privateSet.id && s._count.cards === 3)).toBe(true);

    // Temizlik
    await deleteStudySetForUser({ id: privateSet.id }, alice);
    await db.user.deleteMany({ where: { email: { in: [aliceEmail, bobEmail] } } });
  }, 20_000);
});

