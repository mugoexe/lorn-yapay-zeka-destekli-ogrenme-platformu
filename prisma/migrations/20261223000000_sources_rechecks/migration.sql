-- AlterTable
ALTER TABLE "Flashcard" ADD COLUMN "alternateJson" TEXT;
ALTER TABLE "Flashcard" ADD COLUMN "evidenceJson" TEXT;

-- AlterTable
ALTER TABLE "StudioArtifact" ADD COLUMN "evidenceJson" TEXT;

-- CreateTable
CREATE TABLE "Recheck" (
    "paired" BOOLEAN NOT NULL DEFAULT false,
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "expected" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "dueAt" DATETIME NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "hinted" BOOLEAN NOT NULL DEFAULT false,
    "answeredAt" DATETIME,
    CONSTRAINT "Recheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Recheck_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Flashcard" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Recheck_userId_status_dueAt_idx" ON "Recheck"("userId", "status", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "Recheck_attemptId_cardId_key" ON "Recheck"("attemptId", "cardId");
