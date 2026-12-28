"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/server/auth/guards";
import {
  createNotePageForUser,
  createStudySetFromNotePageForUser,
  deleteNoteBlockForUser,
  deleteNotePageForUser,
  exportNotePageMarkdownForUser,
  getNotePageDetailForUser,
  importMarkdownAsNotePageForUser,
  insertNoteBlockForUser,
  listUserNotePages,
  moveNoteBlockForUser,
  sendNotebookEntryToNotesForUser,
  updateNoteBlockForUser,
  updateNotePageMetaForUser,
} from "./service";

function fail(err: unknown) {
  if (err instanceof AppError) {
    return { ok: false as const, error: err.message };
  }
  return { ok: false as const, error: "İşlem sırasında beklenmeyen bir hata oluştu." };
}

export async function listUserNotePagesAction() {
  try {
    const pages = await listUserNotePages();
    return { ok: true as const, data: pages };
  } catch (err) {
    return fail(err);
  }
}

export async function getNotePageDetailAction(pageId: string) {
  try {
    const detail = await getNotePageDetailForUser(pageId);
    return { ok: true as const, data: detail };
  } catch (err) {
    return fail(err);
  }
}

export async function createNotePageAction(rawInput: unknown) {
  try {
    const created = await createNotePageForUser(rawInput);
    revalidatePath("/notes");
    return { ok: true as const, data: created };
  } catch (err) {
    return fail(err);
  }
}

export async function updateNotePageMetaAction(rawInput: unknown) {
  try {
    const updated = await updateNotePageMetaForUser(rawInput);
    revalidatePath("/notes");
    revalidatePath(`/notes/${updated.id}`);
    return { ok: true as const, data: updated };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteNotePageAction(rawInput: unknown) {
  try {
    const res = await deleteNotePageForUser(rawInput);
    revalidatePath("/notes");
    return { ok: true as const, data: res };
  } catch (err) {
    return fail(err);
  }
}

export async function insertNoteBlockAction(rawInput: unknown) {
  try {
    const created = await insertNoteBlockForUser(rawInput);
    revalidatePath(`/notes/${created.pageId}`);
    return { ok: true as const, data: created };
  } catch (err) {
    return fail(err);
  }
}

export async function updateNoteBlockAction(rawInput: unknown) {
  try {
    const updated = await updateNoteBlockForUser(rawInput);
    return { ok: true as const, data: updated };
  } catch (err) {
    return fail(err);
  }
}

export async function moveNoteBlockAction(rawInput: unknown) {
  try {
    const moved = await moveNoteBlockForUser(rawInput);
    return { ok: true as const, data: moved };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteNoteBlockAction(rawInput: unknown) {
  try {
    const deleted = await deleteNoteBlockForUser(rawInput);
    return { ok: true as const, data: deleted };
  } catch (err) {
    return fail(err);
  }
}

export async function exportNotePageMarkdownAction(pageId: string) {
  try {
    const exported = await exportNotePageMarkdownForUser(pageId);
    return { ok: true as const, data: exported };
  } catch (err) {
    return fail(err);
  }
}

export async function importMarkdownNoteAction(rawInput: unknown) {
  try {
    const created = await importMarkdownAsNotePageForUser(rawInput);
    revalidatePath("/notes");
    return { ok: true as const, data: created };
  } catch (err) {
    return fail(err);
  }
}

export async function sendNotebookEntryToNotesAction(rawInput: unknown) {
  try {
    const result = await sendNotebookEntryToNotesForUser(rawInput);
    revalidatePath("/notes");
    revalidatePath(`/notes/${result.pageId}`);
    return { ok: true as const, data: result };
  } catch (err) {
    return fail(err);
  }
}

export async function createStudySetFromNoteAction(rawInput: unknown) {
  try {
    const result = await createStudySetFromNotePageForUser(rawInput);
    revalidatePath("/library");
    revalidatePath("/today");
    revalidatePath(`/notes/${result.pageId}`);
    return { ok: true as const, data: result };
  } catch (err) {
    return fail(err);
  }
}
