import { z } from "zod";

export const visibilitySchema = z.enum(["PRIVATE", "CLASS_ONLY", "PUBLIC"]);
export type SetVisibility = z.infer<typeof visibilitySchema>;

export const createFolderSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Klasör adı boş olamaz")
      .max(80, "Klasör adı en fazla 80 karakter olabilir"),
    description: z.string().trim().max(240).optional().default(""),
    isPinned: z.boolean().optional().default(false),
  })
  .strict();

export const updateFolderSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1, "Klasör adı boş olamaz").max(80),
    description: z.string().trim().max(240).optional().default(""),
  })
  .strict();

export const toggleFolderPinSchema = z
  .object({
    id: z.string().min(1),
    isPinned: z.boolean(),
  })
  .strict();

export const idOnlySchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const createClassGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Sınıf veya grup adı en az 2 karakter olmalıdır")
      .max(90, "Sınıf adı en fazla 90 karakter olabilir"),
    description: z.string().trim().max(240).optional().default(""),
    isStudyGroup: z.boolean().optional().default(false),
  })
  .strict();

export const flashcardItemSchema = z
  .object({
    id: z.string().min(1).optional(),
    term: z
      .string()
      .trim()
      .min(1, "Terim alanı boş bırakılamaz")
      .max(500, "Terim en fazla 500 karakter olabilir"),
    definition: z
      .string()
      .trim()
      .min(1, "Tanım alanı boş bırakılamaz")
      .max(1500, "Tanım en fazla 1500 karakter olabilir"),
    hint: z.string().trim().max(300).optional().default(""),
  })
  .strict();

export type FlashcardDraft = z.infer<typeof flashcardItemSchema>;

export const upsertStudySetSchema = z
  .object({
    id: z.string().min(1).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Set başlığı en az 2 karakter olmalıdır")
      .max(120, "Set başlığı en fazla 120 karakter olabilir"),
    description: z.string().trim().max(400).optional().default(""),
    visibility: visibilitySchema.default("PRIVATE"),
    folderId: z.string().min(1).nullable().optional().default(null),
    classId: z.string().min(1).nullable().optional().default(null),
    cards: z
      .array(flashcardItemSchema)
      .min(1, "Set en az 1 bilgi kartı içermelidir")
      .max(300, "Tek sette en fazla 300 bilgi kartı bulunabilir"),
  })
  .strict();

export type UpsertStudySetInput = z.infer<typeof upsertStudySetSchema>;

export const bulkImportInputSchema = z
  .object({
    rawText: z.string().min(1, "İçe aktarılacak metin boş olamaz").max(100_000),
    delimiter: z.enum(["auto", "tab", "comma", "semicolon", "dash"]).default("auto"),
  })
  .strict();

export const libraryFilterSchema = z
  .object({
    tab: z
      .enum(["flashcards", "notebooks", "activities", "classes", "folders", "tests"])
      .default("flashcards"),
    q: z.string().trim().max(100).default(""),
    sort: z.enum(["recent", "alpha", "cards"]).default("recent"),
    folderId: z.string().max(64).optional(),
    take: z.coerce.number().int().min(1).max(50).default(30),
  })
  .strict();

export const globalSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(80),
  })
  .strict();

