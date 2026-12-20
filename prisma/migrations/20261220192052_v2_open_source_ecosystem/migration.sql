-- AlterTable
ALTER TABLE "NotebookSource" ADD COLUMN "sourceUrl" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STUDENT',
    "dailyStreak" INTEGER NOT NULL DEFAULT 0,
    "lastStudyAt" DATETIME,
    "aiDailyLimit" INTEGER NOT NULL DEFAULT 50,
    "aiProviderPref" TEXT NOT NULL DEFAULT 'SYSTEM',
    "aiModelPref" TEXT,
    "aiBaseUrl" TEXT,
    "aiApiKeyEnc" TEXT,
    "aiKeyHint" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("aiDailyLimit", "createdAt", "dailyStreak", "email", "id", "lastStudyAt", "name", "passwordHash", "role", "updatedAt") SELECT "aiDailyLimit", "createdAt", "dailyStreak", "email", "id", "lastStudyAt", "name", "passwordHash", "role", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
