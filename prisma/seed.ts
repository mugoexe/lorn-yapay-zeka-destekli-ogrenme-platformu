import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Lorn2026!", 12);

  const student = await prisma.user.upsert({
    where: { email: "ogrenci@lorn.edu.tr" },
    update: { name: "Muharrem Ünal", role: "STUDENT" },
    create: {
      name: "Muharrem Ünal",
      email: "ogrenci@lorn.edu.tr",
      passwordHash,
      role: "STUDENT",
      dailyStreak: 4,
    },
  });

  const instructor = await prisma.user.upsert({
    where: { email: "celal.demir@lorn.edu.tr" },
    update: { name: "Öğr. Gör. Celal DEMİR", role: "INSTRUCTOR" },
    create: {
      name: "Öğr. Gör. Celal DEMİR",
      email: "celal.demir@lorn.edu.tr",
      passwordHash,
      role: "INSTRUCTOR",
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@lorn.edu.tr" },
    update: { name: "LORN Sistem Yöneticisi", role: "ADMIN" },
    create: {
      name: "LORN Sistem Yöneticisi",
      email: "admin@lorn.edu.tr",
      passwordHash,
      role: "ADMIN",
    },
  });

  const aiFolder = await prisma.folder.upsert({
    where: { id: "seed-folder-ai" },
    update: { isPinned: true },
    create: {
      id: "seed-folder-ai",
      ownerId: student.id,
      name: "Yapay Zekâ ve Bulut Teknolojileri",
      description: "Makine öğrenmesi metrikleri ve RAG ders notları",
      isPinned: true,
    },
  });

  const enFolder = await prisma.folder.upsert({
    where: { id: "seed-folder-en" },
    update: { isPinned: true },
    create: {
      id: "seed-folder-en",
      ownerId: student.id,
      name: "İngilizce Kelime Çalışmaları",
      description: "Tatil ve doğa kelime kartları",
      isPinned: true,
    },
  });

  const classGroup = await prisma.classGroup.upsert({
    where: { inviteCode: "BARTIN26" },
    update: {},
    create: {
      id: "seed-class-bmyo",
      ownerId: instructor.id,
      name: "Bartın MYO — Yapay Zekâ Operatörlüğü",
      description: "Final projesi ve ders çalışma setleri sınıfı",
      inviteCode: "BARTIN26",
      isStudyGroup: false,
    },
  });

  await prisma.classMember.upsert({
    where: { classId_userId: { classId: classGroup.id, userId: instructor.id } },
    update: {},
    create: { classId: classGroup.id, userId: instructor.id, role: "OWNER" },
  });

  await prisma.classMember.upsert({
    where: { classId_userId: { classId: classGroup.id, userId: student.id } },
    update: {},
    create: { classId: classGroup.id, userId: student.id, role: "MEMBER" },
  });

  const englishSet = await prisma.studySet.upsert({
    where: { id: "seed-set-ingilizce" },
    update: {},
    create: {
      id: "seed-set-ingilizce",
      ownerId: student.id,
      folderId: enFolder.id,
      title: "ingilizce",
      description: "Tatil, deniz ve aktivite temel kelime seti (11 terim)",
      visibility: "PUBLIC",
      shareToken: "seed-share-ingilizce",
    },
  });

  const englishTerms = [
    ["tatil", "holiday", "Yıllık dinlenme dönemi"],
    ["deniz", "sea", "Tuzlu su kütlesi"],
    ["deniz kabuğu", "shell", "Sahilde bulunan sert dış kabuk"],
    ["kumsal", "beach", "Deniz kenarındaki kumluk alan"],
    ["kum", "sand", "Kumsalı oluşturan ince taneler"],
    ["dalış", "diving", "Su altına yapılan spor"],
    ["gezi", "sightseeing", "Turistik yerleri görme etkinliği"],
    ["güneşlenmek", "sunbathing", "Güneş altında dinlenmek"],
    ["ada", "island", "Dört tarafı suyla çevrili kara"],
    ["dalga", "wave", "Rüzgarla oluşan su hareketi"],
    ["okyanus", "ocean", "Kıtaları ayıran büyük deniz"],
  ] as const;

  await prisma.flashcard.deleteMany({ where: { setId: englishSet.id } });
  await prisma.flashcard.createMany({
    data: englishTerms.map(([term, definition, hint], idx) => ({
      setId: englishSet.id,
      position: idx,
      term,
      definition,
      hint,
    })),
  });

  const mlSet = await prisma.studySet.upsert({
    where: { id: "seed-set-ml-metrics" },
    update: {},
    create: {
      id: "seed-set-ml-metrics",
      ownerId: student.id,
      folderId: aiFolder.id,
      classId: classGroup.id,
      title: "Makine Öğrenmesi — Model Başarı Metrikleri",
      description: "Sınıflandırma ve regresyon değerlendirme ölçütleri",
      visibility: "PUBLIC",
      shareToken: "seed-share-ml-metrics",
    },
  });

  const mlTerms = [
    ["Doğruluk (Accuracy)", "(TP + TN) / Toplam Veri — Dengesiz veri setlerinde yanıltıcı olabilir.", "Sınıflandırma"],
    ["Kesinlik (Precision)", "TP / (TP + FP) — Yanlış alarmın (FP) maliyetli olduğu spam filtrelemede kritiktir.", "Pozitif tahmin başarısı"],
    ["Duyarlılık (Recall)", "TP / (TP + FN) — Kaçırılan vakaların (FN) hayati olduğu tıbbi teşhiste önceliklidir.", "Gerçek pozitif yakalama"],
    ["F1-Skoru", "Kesinlik ve Duyarlılığın harmonik ortalamasıdır.", "Dengesiz veri özeti"],
    ["ROC-AUC", "Modelin sınıfları ayırt etme gücünü gösterir (1.0 mükemmel, 0.5 rastgele).", "Eşik bağımsız metrik"],
    ["RMSE", "Kök Ortalama Kare Hata — Hataların karesi alındığı için büyük hatalara ağır ceza verir.", "Regresyon"],
    ["MAE", "Ortalama Mutlak Hata — Aykırı değerlere karşı daha dayanıklıdır.", "Regresyon"],
    ["R-Kare (R²)", "Modelin bağımlı değişkendeki varyansın yüzde kaçını açıklayabildiğini gösterir.", "Açıklayıcılık oranı"],
  ] as const;

  await prisma.flashcard.deleteMany({ where: { setId: mlSet.id } });
  await prisma.flashcard.createMany({
    data: mlTerms.map(([term, definition, hint], idx) => ({
      setId: mlSet.id,
      position: idx,
      term,
      definition,
      hint,
    })),
  });

  await prisma.notebook.upsert({
    where: { id: "seed-notebook-ml" },
    update: {},
    create: {
      id: "seed-notebook-ml",
      ownerId: student.id,
      folderId: aiFolder.id,
      title: "Machine Learning and AI Operator Course Syllabus",
      description: "Kümeleme, Regresyon ve Model Başarı Metrikleri PDF kaynak defteri",
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });

