ALTER TABLE "NotebookMessage" ADD COLUMN "actorId" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotebookMessage" ADD COLUMN "contextKey" TEXT;
ALTER TABLE "NotebookMessage" ADD COLUMN "topic" TEXT;
CREATE INDEX "NotebookMessage_notebookId_actorId_createdAt_idx" ON "NotebookMessage"("notebookId","actorId","createdAt");
