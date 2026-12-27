import { z } from "zod";

export const createNotebookSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Not defteri başlığı en az 2 karakter olmalıdır")
      .max(120, "Başlık en fazla 120 karakter olabilir"),
    description: z.string().trim().max(300).optional().default(""),
    folderId: z.string().min(1).nullable().optional().default(null),
  })
  .strict();

export const addPastedSourceSchema = z
  .object({
    notebookId: z.string().min(1),
    title: z.string().trim().min(2, "Kaynak başlığı en az 2 karakter olmalıdır").max(140),
    content: z
      .string()
      .trim()
      .min(20, "Kaynak metni anlamlı analiz için en az 20 karakter olmalıdır")
      .max(250_000),
    sourceType: z.enum(["TEXT", "URL"]).default("TEXT"),
  })
  .strict();

export const addWebOrYouTubeSourceSchema = z
  .object({
    notebookId: z.string().min(1),
    url: z.string().trim().url("Geçerli bir YouTube veya Web URL adresi giriniz.").max(1000),
    customTitle: z.string().trim().max(140).optional().default(""),
    manualTranscript: z.string().trim().max(250_000).optional().default(""),
  })
  .strict();

export const toggleSourceSelectionSchema = z
  .object({
    notebookId: z.string().min(1),
    sourceId: z.string().min(1),
    isSelected: z.boolean(),
  })
  .strict();

export const toggleAllSourcesSchema = z
  .object({
    notebookId: z.string().min(1),
    isSelected: z.boolean(),
  })
  .strict();

export const deleteNotebookSourceSchema = z
  .object({
    notebookId: z.string().min(1),
    sourceId: z.string().min(1),
  })
  .strict();

const summaryStyle = z.enum(["short", "detailed", "academic", "exam", "linked"]).optional();
export const notebookSummaryRequestSchema = z
  .object({ summaryStyle, notebookId: z.string().min(1) })
  .strict();

export const notebookAskQuestionSchema = z
  .object({
    summaryStyle,
    notebookId: z.string().min(1),
    topicId: z.string().min(1).max(80).optional(),
    resetContext: z.boolean().optional(),
    question: z
      .string()
      .trim()
      .min(3, "Sorunuz en az 3 karakter olmalıdır")
      .max(1000, "Soru en fazla 1000 karakter olabilir"),
  })
  .strict();

export const toggleSavedNoteSchema = z
  .object({
    notebookId: z.string().min(1),
    messageId: z.string().min(1),
    isSavedNote: z.boolean(),
  })
  .strict();

export const socraticAskSchema = z
  .object({
    question: z.string().trim().min(3).max(600),
    pathname: z.string().trim().max(200).optional().default("/library"),
  })
  .strict();
