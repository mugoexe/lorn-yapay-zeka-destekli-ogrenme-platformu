import { canManageGroup, canAssign } from "@/server/auth/class-policy";
import { cache } from "react";
import { db } from "@/server/db";
import { auth, type AuthenticatedActor } from "@/server/auth";
import type { UserRole } from "@/features/auth/schemas";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

const resolveFreshSessionActor = cache(async (): Promise<AuthenticatedActor | null> => {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const freshUser = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!freshUser) {
    return null;
  }

  return {
    id: freshUser.id,
    name: freshUser.name,
    email: freshUser.email,
    role: (freshUser.role as UserRole) ?? "STUDENT",
  };
});

export async function getOptionalActor(
  override?: AuthenticatedActor | null,
): Promise<AuthenticatedActor | null> {
  if (override !== undefined) {
    return override;
  }
  return resolveFreshSessionActor();
}

export async function requireAuth(
  override?: AuthenticatedActor | null,
): Promise<AuthenticatedActor> {
  const actor = await getOptionalActor(override);
  if (!actor) {
    throw new AppError(401, "UNAUTHORIZED", "Bu işlem için oturum açmanız gerekiyor.");
  }
  return actor;
}

export async function requireRole(
  allowedRoles: readonly UserRole[],
  override?: AuthenticatedActor | null,
): Promise<AuthenticatedActor> {
  const actor = await requireAuth(override);
  if (!allowedRoles.includes(actor.role)) {
    throw new AppError(403, "FORBIDDEN", "Bu işlem için yetkiniz bulunmuyor.");
  }
  return actor;
}

export async function assertFolderOwnership(folderId: string, actor: AuthenticatedActor) {
  const folder = await db.folder.findUnique({
    where: { id: folderId },
    select: { id: true, ownerId: true, name: true, isPinned: true },
  });
  if (!folder) {
    throw new AppError(404, "NOT_FOUND", "Klasör bulunamadı.");
  }
  if (folder.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Bu klasöre erişim veya düzenleme yetkiniz yok.");
  }
  return folder;
}

export async function assertClassOwnership(classId: string, actor: AuthenticatedActor) {
  const group = await db.classGroup.findUnique({
    where: { id: classId },
    select: { id: true, ownerId: true, name: true, isStudyGroup: true },
  });
  if (!group) {
    throw new AppError(404, "NOT_FOUND", "Sınıf veya çalışma grubu bulunamadı.");
  }
  if (!canManageGroup(actor, group)) {
    throw new AppError(403, "FORBIDDEN", "Bu sınıfı yönetme yetkiniz yok.");
  }
  return group;
}

export async function assertSetReadAccess(setId: string, actor: AuthenticatedActor | null) {
  const studySet = await db.studySet.findUnique({
    where: { id: setId },
    select: {
      id: true,
      ownerId: true,
      classId: true,
      visibility: true,
      title: true,
    },
  });

  if (!studySet) {
    throw new AppError(404, "NOT_FOUND", "Bilgi kartı seti bulunamadı.");
  }

  if (studySet.visibility === "PUBLIC") {
    return studySet;
  }

  if (!actor) {
    throw new AppError(403, "FORBIDDEN", "Bu özel sete erişim yetkiniz bulunmuyor.");
  }

  if (studySet.ownerId === actor.id || actor.role === "ADMIN") {
    return studySet;
  }

  if (studySet.visibility === "CLASS_ONLY" && studySet.classId) {
    const membership = await db.classMember.findUnique({
      where: {
        classId_userId: {
          classId: studySet.classId,
          userId: actor.id,
        },
      },
      select: { id: true },
    });
    if (membership) {
      return studySet;
    }
  }

  throw new AppError(403, "FORBIDDEN", "Bu bilgi kartı setine erişim yetkiniz bulunmuyor.");
}

export async function assertSetWriteAccess(setId: string, actor: AuthenticatedActor) {
  const studySet = await db.studySet.findUnique({
    where: { id: setId },
    select: { id: true, ownerId: true, title: true },
  });
  if (!studySet) {
    throw new AppError(404, "NOT_FOUND", "Bilgi kartı seti bulunamadı.");
  }
  if (studySet.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Bu bilgi kartı setini düzenleme yetkiniz yok.");
  }
  return studySet;
}

export async function assertNotebookReadAccess(
  notebookId: string,
  actor: AuthenticatedActor | null,
) {
  const notebook = await db.notebook.findUnique({
    where: { id: notebookId },
    select: {
      id: true,
      ownerId: true,
      classId: true,
      visibility: true,
      title: true,
    },
  });

  if (!notebook) {
    throw new AppError(404, "NOT_FOUND", "AI Kaynak Defteri bulunamadı.");
  }

  if (notebook.visibility === "PUBLIC") {
    return notebook;
  }

  if (!actor) {
    throw new AppError(403, "FORBIDDEN", "Bu kaynak defterine erişim yetkiniz bulunmuyor.");
  }

  if (notebook.ownerId === actor.id || actor.role === "ADMIN") {
    return notebook;
  }

  if (notebook.visibility === "CLASS_ONLY" && notebook.classId) {
    const member = await db.classMember.findUnique({
      where: { classId_userId: { classId: notebook.classId, userId: actor.id } },
      select: { id: true },
    });
    if (member) {
      return notebook;
    }
  }

  throw new AppError(403, "FORBIDDEN", "Bu kaynak defterine erişim yetkiniz bulunmuyor.");
}

export async function assertNotebookWriteAccess(notebookId: string, actor: AuthenticatedActor) {
  const notebook = await db.notebook.findUnique({
    where: { id: notebookId },
    select: { id: true, ownerId: true, title: true },
  });
  if (!notebook) {
    throw new AppError(404, "NOT_FOUND", "AI Kaynak Defteri bulunamadı.");
  }
  if (notebook.ownerId !== actor.id && actor.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Bu kaynak defterini düzenleme yetkiniz yok.");
  }
  return notebook;
}

export async function assertMaterialAccess(classId: string, actor: AuthenticatedActor) {
  const group = await db.classGroup.findUnique({
    where: { id: classId },
    select: {
      ownerId: true,
      isStudyGroup: true,
      members: { where: { userId: actor.id }, select: { id: true } },
    },
  });
  if (!group || !canAssign(actor, group, group.members.length > 0))
    throw new AppError(403, "FORBIDDEN", "Bu alana materyal atama yetkiniz yok.");
}
