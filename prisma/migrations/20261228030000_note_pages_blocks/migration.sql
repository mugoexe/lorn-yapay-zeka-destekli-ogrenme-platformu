-- CreateTable
CREATE TABLE "NotePage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "parentId" TEXT,
    "folderId" TEXT,
    "notebookId" TEXT,
    "title" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '📝',
    "coverColor" TEXT,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "orderKey" TEXT NOT NULL DEFAULT 'i',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NotePage_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "NotePage_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "NotePage" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "NotePage_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "NotePage_notebookId_fkey" FOREIGN KEY ("notebookId") REFERENCES "Notebook" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NoteBlock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pageId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'PARAGRAPH',
    "content" TEXT NOT NULL DEFAULT '',
    "propsJson" TEXT NOT NULL DEFAULT '{}',
    "orderKey" TEXT NOT NULL,
    "linkedSetId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NoteBlock_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "NotePage" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "NoteBlock_linkedSetId_fkey" FOREIGN KEY ("linkedSetId") REFERENCES "StudySet" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "NotePage_ownerId_isArchived_isPinned_updatedAt_idx" ON "NotePage"("ownerId", "isArchived", "isPinned", "updatedAt");

-- CreateIndex
CREATE INDEX "NotePage_ownerId_parentId_orderKey_idx" ON "NotePage"("ownerId", "parentId", "orderKey");

-- CreateIndex
CREATE INDEX "NotePage_notebookId_idx" ON "NotePage"("notebookId");

-- CreateIndex
CREATE INDEX "NoteBlock_pageId_orderKey_idx" ON "NoteBlock"("pageId", "orderKey");

-- CreateIndex
CREATE INDEX "NoteBlock_linkedSetId_idx" ON "NoteBlock"("linkedSetId");
