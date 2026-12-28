import { z } from "zod";

export const NOTE_BLOCK_TYPES = [
  "PARAGRAPH",
  "HEADING_1",
  "HEADING_2",
  "HEADING_3",
  "BULLET_ITEM",
  "NUMBERED_ITEM",
  "TODO",
  "TOGGLE",
  "CALLOUT",
  "QUOTE",
  "CODE",
  "TABLE",
  "DIVIDER",
  "STUDY_SET_EMBED",
] as const;

export type NoteBlockType = (typeof NOTE_BLOCK_TYPES)[number];

export const NOTE_COVER_COLORS = [
  "indigo",
  "emerald",
  "amber",
  "rose",
  "sky",
  "violet",
] as const;

export type NoteCoverColor = (typeof NOTE_COVER_COLORS)[number];

export const noteBlockPropsSchema = z
  .object({
    checked: z.boolean().optional(),
    collapsed: z.boolean().optional(),
    body: z.string().max(12_000).optional(),
    tone: z.enum(["info", "tip", "warn"]).optional(),
    icon: z.string().max(16).optional(),
    language: z.string().max(32).optional(),
    rows: z.array(z.array(z.string().max(1_000)).max(12)).max(60).optional(),
    sourceTitle: z.string().max(240).optional(),
    pageNumber: z.number().int().min(1).max(10_000).optional(),
    notebookId: z.string().cuid().optional(),
    setTitle: z.string().max(180).optional(),
  })
  .strict();

export type NoteBlockProps = z.infer<typeof noteBlockPropsSchema>;

export const createNotePageSchema = z
  .object({
    title: z.string().trim().min(1, "Sayfa başlığı boş olamaz.").max(160),
    icon: z.string().trim().min(1).max(16).optional(),
    parentId: z.string().cuid().nullable().optional(),
    folderId: z.string().cuid().nullable().optional(),
    notebookId: z.string().cuid().nullable().optional(),
    coverColor: z.enum(NOTE_COVER_COLORS).nullable().optional(),
    initialMarkdown: z.string().max(80_000).optional(),
  })
  .strict();

export const updateNotePageMetaSchema = z
  .object({
    pageId: z.string().cuid(),
    title: z.string().trim().min(1, "Sayfa başlığı boş olamaz.").max(160).optional(),
    icon: z.string().trim().min(1).max(16).optional(),
    coverColor: z.enum(NOTE_COVER_COLORS).nullable().optional(),
    isPinned: z.boolean().optional(),
    parentId: z.string().cuid().nullable().optional(),
    notebookId: z.string().cuid().nullable().optional(),
  })
  .strict();

export const deleteNotePageSchema = z
  .object({
    pageId: z.string().cuid(),
  })
  .strict();

export const insertNoteBlockSchema = z
  .object({
    pageId: z.string().cuid(),
    type: z.enum(NOTE_BLOCK_TYPES).default("PARAGRAPH"),
    content: z.string().max(20_000).default(""),
    props: noteBlockPropsSchema.optional(),
    linkedSetId: z.string().cuid().nullable().optional(),
    afterBlockId: z.string().cuid().nullable().optional(),
    beforeBlockId: z.string().cuid().nullable().optional(),
  })
  .strict();

export const updateNoteBlockSchema = z
  .object({
    blockId: z.string().cuid(),
    type: z.enum(NOTE_BLOCK_TYPES).optional(),
    content: z.string().max(20_000).optional(),
    props: noteBlockPropsSchema.optional(),
    linkedSetId: z.string().cuid().nullable().optional(),
  })
  .strict();

export const moveNoteBlockSchema = z
  .object({
    blockId: z.string().cuid(),
    afterBlockId: z.string().cuid().nullable(),
    beforeBlockId: z.string().cuid().nullable(),
  })
  .strict();

export const deleteNoteBlockSchema = z
  .object({
    blockId: z.string().cuid(),
  })
  .strict();

export const importMarkdownNoteSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    markdown: z.string().trim().min(1, "İçe aktarılacak Markdown boş olamaz.").max(120_000),
    parentId: z.string().cuid().nullable().optional(),
  })
  .strict();

export const sendNotebookEntryToNotesSchema = z
  .object({
    notebookId: z.string().cuid(),
    targetPageId: z.string().cuid().nullable().optional(),
    newPageTitle: z.string().trim().min(1).max(160).optional(),
    markdownContent: z.string().trim().min(1).max(80_000),
    entryLabel: z.string().trim().max(120).optional(),
    citations: z
      .array(
        z
          .object({
            refNumber: z.number().int().min(1).max(999),
            sourceTitle: z.string().max(240),
            pageNumber: z.number().int().min(1).max(10_000),
          })
          .strict(),
      )
      .max(60)
      .optional(),
  })
  .strict();

export const createStudySetFromNoteSchema = z
  .object({
    pageId: z.string().cuid(),
    title: z.string().trim().min(2, "Set başlığı en az 2 karakter olmalıdır.").max(140),
    description: z.string().trim().max(500).optional(),
    embedInPage: z.boolean().default(true),
    cards: z
      .array(
        z
          .object({
            term: z.string().trim().min(1, "Terim boş olamaz.").max(500),
            definition: z.string().trim().min(1, "Tanım boş olamaz.").max(2_000),
            hint: z.string().trim().max(240).optional(),
          })
          .strict(),
      )
      .min(1, "En az 1 bilgi kartı bulunmalıdır.")
      .max(300),
  })
  .strict();
