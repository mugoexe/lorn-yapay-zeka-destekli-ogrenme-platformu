-- CreateTable
CREATE TABLE "ReviewDay" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    PRIMARY KEY ("userId", "day"),
    CONSTRAINT "ReviewDay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_StudyProgress" (
    "countedInHistory" BOOLEAN NOT NULL DEFAULT false,
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "easeFactor" REAL NOT NULL DEFAULT 2.5,
    "intervalDays" REAL NOT NULL DEFAULT 0,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "lastRating" INTEGER NOT NULL DEFAULT 0,
    "nextReviewAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StudyProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StudyProgress_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Flashcard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StudyProgress" ("cardId", "easeFactor", "id", "intervalDays", "lastRating", "nextReviewAt", "repetitions", "updatedAt", "userId") SELECT "cardId", "easeFactor", "id", "intervalDays", "lastRating", "nextReviewAt", "repetitions", "updatedAt", "userId" FROM "StudyProgress";
DROP TABLE "StudyProgress";
ALTER TABLE "new_StudyProgress" RENAME TO "StudyProgress";
CREATE INDEX "StudyProgress_userId_nextReviewAt_idx" ON "StudyProgress"("userId", "nextReviewAt");
CREATE UNIQUE INDEX "StudyProgress_userId_cardId_key" ON "StudyProgress"("userId", "cardId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

