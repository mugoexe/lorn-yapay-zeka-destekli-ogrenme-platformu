"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronRight,
  Download,
  EyeOff,
  FilePlus2,
  GitBranch,
  Kanban,
  Layers,
  Link2,
  ListTree,
  Palette,
  PenTool,
  Pin,
  Plus,
  RotateCcw,
  Sigma,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  createNotePageAction,
  deleteNoteBlockAction,
  deleteNotePageAction,
  exportNotePageMarkdownAction,
  insertNoteBlockAction,
  moveNoteBlockAction,
  updateNoteBlockAction,
  updateNotePageMetaAction,
} from "./actions";
import { extractFlashcardCandidatesFromBlocks } from "./markdown-bridge";
import { NoteBlockRow } from "./note-block-row";
import { NotePageTree } from "./page-tree";
import { SLASH_COMMANDS, type SlashCommandOption } from "./slash-commands";
import type { NoteBlockProps, NoteBlockType, NoteCoverColor } from "./schemas";
import type { NoteBlockItem, NotePageDetail, NotePageTreeItem } from "./service";

const FlashcardBuilderDialog = dynamic(
  () =>
    import("./flashcard-builder-dialog").then((m) => m.FlashcardBuilderDialog),
  { ssr: false },
);

interface NoteWorkspaceViewProps {
  initialPage: NotePageDetail;
  allPages: NotePageTreeItem[];
  compact?: boolean;
  onNavigatePageInSplit?: (pageId: string) => void;
}

const EMOJI_PRESETS = [
  "📝",
  "📘",
  "🧠",
  "🎯",
  "🔬",
  "⚡",
  "📐",
  "💡",
  "🗂️",
  "🚀",
  "🧪",
  "📌",
];

const COVER_STYLES: Record<NoteCoverColor, string> = {
  indigo: "from-indigo-600/40 via-blue-600/25 to-transparent border-indigo-500/30",
  emerald: "from-emerald-600/40 via-teal-600/25 to-transparent border-emerald-500/30",
  amber: "from-amber-500/40 via-orange-500/25 to-transparent border-amber-500/30",
  rose: "from-rose-600/40 via-pink-600/25 to-transparent border-rose-500/30",
  sky: "from-sky-500/40 via-cyan-500/25 to-transparent border-sky-500/30",
  violet: "from-violet-600/40 via-purple-600/25 to-transparent border-violet-500/30",
};

const COVER_DOT_CLASSES: Record<NoteCoverColor, string> = {
  indigo: "bg-indigo-600",
  emerald: "bg-emerald-600",
  amber: "bg-amber-500",
  rose: "bg-rose-600",
  sky: "bg-sky-500",
  violet: "bg-violet-600",
};

export function NoteWorkspaceView({
  initialPage,
  allPages,
  compact = false,
  onNavigatePageInSplit,
}: NoteWorkspaceViewProps) {
  const router = useRouter();
  const { notify } = useToast();

  const [title, setTitle] = React.useState(initialPage.title);
  const [icon, setIcon] = React.useState(initialPage.icon);
  const [coverColor, setCoverColor] = React.useState<NoteCoverColor | null>(
    initialPage.coverColor,
  );
  const [isPinned, setIsPinned] = React.useState(initialPage.isPinned);
  const [blocks, setBlocks] = React.useState<NoteBlockItem[]>(initialPage.blocks);
  const [focusedBlockId, setFocusedBlockId] = React.useState<string | null>(
    initialPage.blocks[0]?.id ?? null,
  );
  const [pendingCount, setPendingCount] = React.useState(0);
  const [emojiMenuOpen, setEmojiMenuOpen] = React.useState(false);
  const [coverMenuOpen, setCoverMenuOpen] = React.useState(false);
  const [mobileTreeOpen, setMobileTreeOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletingPage, setDeletingPage] = React.useState(false);
  const [cardModalOpen, setCardModalOpen] = React.useState(false);

  // Sürükle-bırak durumu
  const dragSourceIdxRef = React.useRef<number | null>(null);
  const [dropTarget, setDropTarget] = React.useState<{
    index: number;
    pos: "before" | "after";
  } | null>(null);

  const [slashBlockId, setSlashBlockId] = React.useState<string | null>(null);
  const [slashQuery, setSlashQuery] = React.useState("");
  const [slashActiveIdx, setSlashActiveIdx] = React.useState(0);

  const blockRefs = React.useRef<Record<string, HTMLTextAreaElement | null>>({});
  const saveTimers = React.useRef<Record<string, number>>({});
  const titleTimer = React.useRef<number | null>(null);
  const activePageIdRef = React.useRef(initialPage.id);

  const clearAllTimers = React.useCallback(() => {
    for (const key of Object.keys(saveTimers.current)) {
      window.clearTimeout(saveTimers.current[key]);
      delete saveTimers.current[key];
    }
    if (titleTimer.current) {
      window.clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
  }, []);

  React.useEffect(() => clearAllTimers, [clearAllTimers]);

  React.useEffect(() => {
    if (activePageIdRef.current !== initialPage.id) {
      clearAllTimers();
      activePageIdRef.current = initialPage.id;
      setTitle(initialPage.title);
      setIcon(initialPage.icon);
      setCoverColor(initialPage.coverColor);
      setIsPinned(initialPage.isPinned);
      setBlocks(initialPage.blocks);
      setFocusedBlockId(initialPage.blocks[0]?.id ?? null);
      setPendingCount(0);
      return;
    }

    setBlocks((prev) => {
      const existingIds = new Set(prev.map((b) => b.id));
      const newlyAdded = initialPage.blocks.filter((b) => !existingIds.has(b.id));
      if (newlyAdded.length === 0) return prev;
      return [...prev, ...newlyAdded];
    });
  }, [initialPage, clearAllTimers]);

  const deferredBlocks = React.useDeferredValue(blocks);
  const liveCandidates = React.useMemo(
    () => extractFlashcardCandidatesFromBlocks(deferredBlocks),
    [deferredBlocks],
  );

  // Otomatik İçindekiler (Table of Contents) başlık listesi
  const tocHeadings = React.useMemo(
    () =>
      deferredBlocks
        .filter(
          (b) =>
            (b.type === "HEADING_1" ||
              b.type === "HEADING_2" ||
              b.type === "HEADING_3") &&
            b.content.trim().length > 0,
        )
        .map((b) => ({
          id: b.id,
          text: b.content.replace(/[*_`~=]/g, "").trim(),
          level: b.type === "HEADING_1" ? 1 : b.type === "HEADING_2" ? 2 : 3,
        })),
    [deferredBlocks],
  );

  const filteredSlashCommands = React.useMemo(() => {
    const q = slashQuery.trim().toLocaleLowerCase("tr-TR");
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLocaleLowerCase("tr-TR").includes(q) ||
        cmd.keywords.some((kw) => kw.includes(q)),
    );
  }, [slashQuery]);

  const navigateToPage = React.useCallback(
    (pageId: string) => {
      if (onNavigatePageInSplit) {
        onNavigatePageInSplit(pageId);
      } else {
        router.push(`/notes/${pageId}`);
      }
    },
    [onNavigatePageInSplit, router],
  );

  const scheduleBlockSave = React.useCallback(
    (
      blockId: string,
      payload: {
        type?: NoteBlockType;
        content?: string;
        props?: NoteBlockProps;
      },
    ) => {
      const existing = saveTimers.current[blockId];
      if (existing) {
        window.clearTimeout(existing);
      } else {
        setPendingCount((c) => c + 1);
      }
      saveTimers.current[blockId] = window.setTimeout(async () => {
        delete saveTimers.current[blockId];
        const res = await updateNoteBlockAction({ blockId, ...payload });
        setPendingCount((c) => Math.max(0, c - 1));
        if (!res.ok) notify(res.error, "error");
      }, 350);
    },
    [notify],
  );

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (titleTimer.current) {
      window.clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    if (!nextTitle.trim()) return;
    setPendingCount((c) => c + 1);
    titleTimer.current = window.setTimeout(async () => {
      titleTimer.current = null;
      const res = await updateNotePageMetaAction({
        pageId: initialPage.id,
        title: nextTitle.trim(),
      });
      setPendingCount((c) => Math.max(0, c - 1));
      if (!res.ok) notify(res.error, "error");
    }, 400);
  }

  async function handleMetaQuickUpdate(patch: {
    icon?: string;
    coverColor?: NoteCoverColor | null;
    isPinned?: boolean;
  }) {
    if (patch.icon !== undefined) setIcon(patch.icon);
    if (patch.coverColor !== undefined) setCoverColor(patch.coverColor);
    if (patch.isPinned !== undefined) setIsPinned(patch.isPinned);

    const res = await updateNotePageMetaAction({
      pageId: initialPage.id,
      ...patch,
    });
    if (!res.ok) notify(res.error, "error");
  }

  async function handleCreateSubpage(parentId: string) {
    const res = await createNotePageAction({
      title: "Yeni Alt Sayfa",
      icon: "📄",
      parentId,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    navigateToPage(res.data.id);
  }

  const handleNavigateWikiLink = React.useCallback(
    async (targetTitle: string, matchedPage?: NotePageTreeItem) => {
      if (matchedPage) {
        navigateToPage(matchedPage.id);
        return;
      }
      const res = await createNotePageAction({
        title: targetTitle.slice(0, 160),
        icon: "📄",
        parentId: initialPage.id,
      });
      if (!res.ok) {
        notify(res.error, "error");
        return;
      }
      notify(`"${res.data.title}" bağlı sayfası oluşturuldu.`, "success");
      navigateToPage(res.data.id);
    },
    [initialPage.id, navigateToPage, notify],
  );

  async function handleConfirmDeletePage() {
    clearAllTimers();
    setDeletingPage(true);
    const res = await deleteNotePageAction({ pageId: initialPage.id });
    setDeletingPage(false);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    setDeleteDialogOpen(false);
    notify("Not sayfası silindi.", "info");
    router.push("/notes");
  }

  const updateLocalBlock = React.useCallback(
    (blockId: string, updater: (b: NoteBlockItem) => NoteBlockItem) => {
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const next = updater(b);
          scheduleBlockSave(blockId, {
            type: next.type,
            content: next.content,
            props: next.props,
          });
          return next;
        }),
      );
    },
    [scheduleBlockSave],
  );

  const applySlashCommand = React.useCallback(
    (blockId: string, cmd: SlashCommandOption) => {
      setSlashBlockId(null);
      setSlashQuery("");
      setSlashActiveIdx(0);
      updateLocalBlock(blockId, (b) => ({
        ...b,
        type: cmd.type,
        content:
          cmd.defaultContent ?? (b.content.startsWith("/") ? "" : b.content),
        props: cmd.defaultProps ? { ...cmd.defaultProps } : {},
      }));
      window.setTimeout(() => {
        blockRefs.current[blockId]?.focus();
      }, 20);
    },
    [updateLocalBlock],
  );

  const handleBlockContentInput = React.useCallback(
    (block: NoteBlockItem, rawValue: string) => {
      if (block.type === "PARAGRAPH") {
        const shortcuts: Array<{
          prefix: string;
          type: NoteBlockType;
          props?: NoteBlockProps;
        }> = [
          { prefix: "# ", type: "HEADING_1" },
          { prefix: "## ", type: "HEADING_2" },
          { prefix: "### ", type: "HEADING_3" },
          { prefix: "- [ ] ", type: "TODO", props: { checked: false } },
          { prefix: "[] ", type: "TODO", props: { checked: false } },
          { prefix: "- ", type: "BULLET_ITEM" },
          { prefix: "* ", type: "BULLET_ITEM" },
          { prefix: "1. ", type: "NUMBERED_ITEM" },
          { prefix: "> ", type: "QUOTE" },
          { prefix: ">> ", type: "TOGGLE", props: { collapsed: false, body: "" } },
          { prefix: "! ", type: "CALLOUT", props: { tone: "tip", icon: "💡" } },
          { prefix: "$$ ", type: "MATH" },
        ];

        for (const sc of shortcuts) {
          if (rawValue.startsWith(sc.prefix)) {
            const rest = rawValue.slice(sc.prefix.length);
            setSlashBlockId(null);
            updateLocalBlock(block.id, (b) => ({
              ...b,
              type: sc.type,
              content: rest,
              props: { ...(sc.props ?? {}), indent: b.props.indent },
            }));
            return;
          }
        }

        if (rawValue === "---") {
          setSlashBlockId(null);
          updateLocalBlock(block.id, (b) => ({
            ...b,
            type: "DIVIDER",
            content: "",
            props: {},
          }));
          return;
        }

        if (rawValue.startsWith("```mermaid")) {
          setSlashBlockId(null);
          updateLocalBlock(block.id, (b) => ({
            ...b,
            type: "DIAGRAM",
            content: "graph LR\n  A[Başla] --> B[Sonuç]",
            props: { language: "mermaid" },
          }));
          return;
        }

        if (rawValue.startsWith("```")) {
          const lang = rawValue.slice(3).trim() || "typescript";
          setSlashBlockId(null);
          updateLocalBlock(block.id, (b) => ({
            ...b,
            type: "CODE",
            content: "",
            props: { language: lang },
          }));
          return;
        }
      }

      if (rawValue.startsWith("/") && !rawValue.includes(" ") && rawValue.length <= 20) {
        setSlashBlockId(block.id);
        setSlashQuery(rawValue.slice(1));
        setSlashActiveIdx(0);
      } else {
        setSlashBlockId((cur) => (cur === block.id ? null : cur));
      }

      updateLocalBlock(block.id, (b) => ({ ...b, content: rawValue }));
    },
    [updateLocalBlock],
  );

  const handleInsertBlockAfter = React.useCallback(
    async (
      afterBlockId: string | null,
      type: NoteBlockType = "PARAGRAPH",
      defaultProps?: NoteBlockProps,
      initialContent = "",
    ) => {
      setPendingCount((c) => c + 1);
      const res = await insertNoteBlockAction({
        pageId: initialPage.id,
        afterBlockId,
        type,
        content: initialContent,
        props: defaultProps,
      });
      setPendingCount((c) => Math.max(0, c - 1));
      if (!res.ok) {
        notify(res.error, "error");
        return;
      }

      setBlocks((prev) => {
        if (!afterBlockId) return [...prev, res.data];
        const idx = prev.findIndex((b) => b.id === afterBlockId);
        if (idx === -1) return [...prev, res.data];
        const copy = [...prev];
        copy.splice(idx + 1, 0, res.data);
        return copy;
      });
      setFocusedBlockId(res.data.id);
      window.setTimeout(() => {
        blockRefs.current[res.data.id]?.focus();
      }, 30);
    },
    [initialPage.id, notify],
  );

  // Görsel yükleme (dosya seçici veya Ctrl+V pano yapıştırma)
  const uploadAndAttachImage = React.useCallback(
    async (file: File, existingImageBlockId?: string) => {
      if (file.size > 8 * 1024 * 1024) {
        notify("Görsel en fazla 8 MB boyutunda olabilir.", "error");
        return;
      }
      setPendingCount((c) => c + 1);
      const fd = new FormData();
      fd.append("pageId", initialPage.id);
      fd.append("file", file);

      try {
        const res = await fetch("/api/notes/media", {
          method: "POST",
          body: fd,
        });
        const payload = (await res.json()) as {
          ok: boolean;
          error?: string;
          data?: { mediaFile: string };
        };
        setPendingCount((c) => Math.max(0, c - 1));

        if (!res.ok || !payload.ok || !payload.data) {
          notify(payload.error ?? "Görsel kaydedilemedi.", "error");
          return;
        }

        const mediaFile = payload.data.mediaFile;
        if (existingImageBlockId) {
          updateLocalBlock(existingImageBlockId, (b) => ({
            ...b,
            type: "IMAGE",
            props: {
              ...b.props,
              mediaFile,
              imageWidth: b.props.imageWidth ?? "md",
            },
          }));
        } else {
          const afterId =
            focusedBlockId ?? blocks[blocks.length - 1]?.id ?? null;
          await handleInsertBlockAfter(afterId, "IMAGE", {
            mediaFile,
            imageWidth: "md",
            caption: "",
          });
        }
        notify("Görsel yerel çalışma alanınıza eklendi.", "success");
      } catch {
        setPendingCount((c) => Math.max(0, c - 1));
        notify("Görsel yüklenirken bağlantı hatası oluştu.", "error");
      }
    },
    [
      blocks,
      focusedBlockId,
      handleInsertBlockAfter,
      initialPage.id,
      notify,
      updateLocalBlock,
    ],
  );

  function handleWorkspacePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const plainText = e.clipboardData?.getData("text/plain") ?? "";
    if (plainText.trim().length > 0) return;
    const items = Array.from(e.clipboardData?.items ?? []);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    void uploadAndAttachImage(file);
  }

  const handleRemoveBlock = React.useCallback(
    async (blockId: string, focusIndex?: number) => {
      if (saveTimers.current[blockId]) {
        window.clearTimeout(saveTimers.current[blockId]);
        delete saveTimers.current[blockId];
        setPendingCount((c) => Math.max(0, c - 1));
      }

      if (blocks.length <= 1) {
        updateLocalBlock(blockId, (b) => ({
          ...b,
          type: "PARAGRAPH",
          content: "",
          props: {},
        }));
        return;
      }
      const prevBlock =
        focusIndex !== undefined && focusIndex > 0 ? blocks[focusIndex - 1] : null;
      setBlocks((prev) => prev.filter((b) => b.id !== blockId));
      const res = await deleteNoteBlockAction({ blockId });
      if (!res.ok) {
        notify(res.error, "error");
        router.refresh();
        return;
      }
      if (prevBlock) {
        setFocusedBlockId(prevBlock.id);
        window.setTimeout(() => {
          blockRefs.current[prevBlock.id]?.focus();
        }, 20);
      }
    },
    [blocks, notify, router, updateLocalBlock],
  );

  const reorderBlockToIndex = React.useCallback(
    async (fromIdx: number, toIdx: number) => {
      if (
        fromIdx === toIdx ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= blocks.length ||
        toIdx >= blocks.length
      ) {
        return;
      }
      const moving = blocks[fromIdx]!;
      const reordered = [...blocks];
      reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moving);

      const afterBlockId = toIdx > 0 ? (reordered[toIdx - 1]?.id ?? null) : null;
      const beforeBlockId =
        toIdx < reordered.length - 1 ? (reordered[toIdx + 1]?.id ?? null) : null;

      setBlocks(reordered);
      setPendingCount((c) => c + 1);
      const res = await moveNoteBlockAction({
        blockId: moving.id,
        afterBlockId,
        beforeBlockId,
      });
      setPendingCount((c) => Math.max(0, c - 1));
      if (!res.ok) {
        notify(res.error, "error");
        router.refresh();
      }
    },
    [blocks, notify, router],
  );

  const handleMoveBlock = React.useCallback(
    (index: number, direction: -1 | 1) => {
      void reorderBlockToIndex(index, index + direction);
    },
    [reorderBlockToIndex],
  );

  // ⋮⋮ Sürükle-bırak olayları
  const handleDragStartBlock = React.useCallback((index: number) => {
    dragSourceIdxRef.current = index;
  }, []);

  const handleDragOverBlock = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>, index: number) => {
      if (dragSourceIdxRef.current === null || dragSourceIdxRef.current === index) {
        return;
      }
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const pos: "before" | "after" =
        e.clientY - rect.top < rect.height / 2 ? "before" : "after";
      setDropTarget((prev) =>
        prev?.index === index && prev.pos === pos ? prev : { index, pos },
      );
    },
    [],
  );

  const handleDropOnBlock = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>, targetIdx: number) => {
      e.preventDefault();
      const fromIdx = dragSourceIdxRef.current;
      const rect = e.currentTarget.getBoundingClientRect();
      const pos: "before" | "after" =
        e.clientY - rect.top < rect.height / 2 ? "before" : "after";
      dragSourceIdxRef.current = null;
      setDropTarget(null);
      if (fromIdx === null || fromIdx === targetIdx) return;

      let insertIdx = pos === "before" ? targetIdx : targetIdx + 1;
      if (fromIdx < insertIdx) insertIdx -= 1;
      void reorderBlockToIndex(fromIdx, Math.max(0, Math.min(blocks.length - 1, insertIdx)));
    },
    [blocks.length, reorderBlockToIndex],
  );

  const handleDragEndBlock = React.useCallback(() => {
    dragSourceIdxRef.current = null;
    setDropTarget(null);
  }, []);

  const handleBlockKeyDown = React.useCallback(
    (
      e: React.KeyboardEvent<HTMLTextAreaElement>,
      block: NoteBlockItem,
      index: number,
    ) => {
      if (slashBlockId === block.id && filteredSlashCommands.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSlashActiveIdx((i) => (i + 1) % filteredSlashCommands.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSlashActiveIdx(
            (i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length,
          );
          return;
        }
        if (e.key === "Enter") {
          e.preventDefault();
          const chosen = filteredSlashCommands[slashActiveIdx] ?? filteredSlashCommands[0]!;
          applySlashCommand(block.id, chosen);
          return;
        }
      }

      if (e.key === "Escape" && slashBlockId === block.id) {
        e.preventDefault();
        setSlashBlockId(null);
        return;
      }

      if (e.key === "Enter" && !e.shiftKey && block.type !== "CODE") {
        e.preventDefault();
        const isListLike =
          block.type === "BULLET_ITEM" ||
          block.type === "NUMBERED_ITEM" ||
          block.type === "TODO";

        if (isListLike && block.content.trim().length === 0) {
          updateLocalBlock(block.id, (b) => ({
            ...b,
            type: "PARAGRAPH",
            props: { indent: b.props.indent },
          }));
          return;
        }

        const nextType: NoteBlockType = isListLike ? block.type : "PARAGRAPH";
        const nextProps: NoteBlockProps = {
          ...(nextType === "TODO" ? { checked: false } : {}),
          ...(block.props.indent ? { indent: block.props.indent } : {}),
        };
        void handleInsertBlockAfter(block.id, nextType, nextProps);
        return;
      }

      if (e.key === "Backspace" && block.content.length === 0) {
        if (block.type !== "PARAGRAPH") {
          e.preventDefault();
          updateLocalBlock(block.id, (b) => ({
            ...b,
            type: "PARAGRAPH",
            props: { indent: b.props.indent },
          }));
          return;
        }
        if ((block.props.indent ?? 0) > 0) {
          e.preventDefault();
          updateLocalBlock(block.id, (b) => ({
            ...b,
            props: { ...b.props, indent: Math.max(0, (b.props.indent ?? 1) - 1) },
          }));
          return;
        }
        if (blocks.length > 1) {
          e.preventDefault();
          void handleRemoveBlock(block.id, index);
        }
      }
    },
    [
      applySlashCommand,
      blocks.length,
      filteredSlashCommands,
      handleInsertBlockAfter,
      handleRemoveBlock,
      slashActiveIdx,
      slashBlockId,
      updateLocalBlock,
    ],
  );

  const registerRef = React.useCallback(
    (blockId: string, el: HTMLTextAreaElement | null) => {
      blockRefs.current[blockId] = el;
    },
    [],
  );

  const insertDirectlyAfter = React.useCallback(
    (afterId: string) => {
      void handleInsertBlockAfter(afterId, "PARAGRAPH");
    },
    [handleInsertBlockAfter],
  );

  function handleToggleSelfTestMode(collapseAll: boolean) {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.type !== "TOGGLE") return b;
        const nextProps = { ...b.props, collapsed: collapseAll };
        scheduleBlockSave(b.id, { props: nextProps });
        return { ...b, props: nextProps };
      }),
    );
    notify(
      collapseAll
        ? "Kendini Dene Modu: Tüm açılır cevaplar gizlendi!"
        : "Tüm açılır cevaplar gösteriliyor.",
      "info",
    );
  }

  async function handleDownloadMarkdown() {
    const res = await exportNotePageMarkdownAction(initialPage.id);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    const blob = new Blob([res.data.markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.data.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`${res.data.filename} cihazınıza indirildi.`, "success");
  }

  function jumpToHeading(blockId: string) {
    setFocusedBlockId(blockId);
    const dom = document.getElementById(`note-block-${blockId}`);
    dom?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const hasToggles = blocks.some((b) => b.type === "TOGGLE");
  let numberedCounter = 0;

  return (
    <div
      onPaste={handleWorkspacePaste}
      className={cn(compact ? "w-full" : "mx-auto max-w-[1440px]")}
    >
      <div
        className={cn(
          "grid gap-5",
          compact
            ? "grid-cols-1"
            : tocHeadings.length > 0
              ? "lg:grid-cols-[240px_1fr] xl:grid-cols-[240px_1fr_220px]"
              : "lg:grid-cols-[250px_1fr]",
        )}
      >
        {/* Sol: Alt Sayfa Ağacı (Split-View modunda gizli) */}
        {!compact ? (
          <aside className="space-y-3">
            <div className="flex items-center justify-between lg:hidden">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMobileTreeOpen((v) => !v)}
              >
                Sayfa Ağacı ({allPages.length})
              </Button>
              <Link
                href="/notes"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Tüm Notlar →
              </Link>
            </div>

            <Card className={cn("p-3.5 lg:block", mobileTreeOpen ? "block" : "hidden")}>
              <div className="mb-2.5 flex items-center justify-between">
                <Link
                  href="/notes"
                  className="text-xs font-bold uppercase tracking-wider text-ink-muted hover:text-ink"
                >
                  ← Notlarım
                </Link>
                <button
                  type="button"
                  onClick={() => void handleCreateSubpage(initialPage.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-card"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Alt Sayfa
                </button>
              </div>
              <NotePageTree
                pages={allPages}
                activePageId={initialPage.id}
                onCreateSubpage={(pid) => void handleCreateSubpage(pid)}
              />
            </Card>
          </aside>
        ) : null}

        {/* Orta: Notion Tarzı Zengin Blok Çalışma Alanı */}
        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden">
            {coverColor && !compact ? (
              <div
                className={cn(
                  "h-28 w-full border-b bg-gradient-to-r",
                  COVER_STYLES[coverColor],
                )}
              />
            ) : null}

            <div className={cn(compact ? "p-4" : "p-5 sm:p-8")}>
              {/* Üst Çubuk */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-ink-muted">
                {!compact ? (
                  <nav aria-label="Sayfa yolu" className="flex flex-wrap items-center gap-1.5">
                    <Link href="/notes" className="hover:text-ink">
                      Notlarım
                    </Link>
                    {initialPage.breadcrumbs.map((bc) => (
                      <React.Fragment key={bc.id}>
                        <span>/</span>
                        <Link href={`/notes/${bc.id}`} className="hover:text-ink">
                          {bc.icon} {bc.title}
                        </Link>
                      </React.Fragment>
                    ))}
                  </nav>
                ) : (
                  <Link
                    href={`/notes/${initialPage.id}`}
                    className="font-bold text-accent hover:underline"
                  >
                    Tam Ekran Not Görünümünde Aç ↗
                  </Link>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    aria-live="polite"
                    className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold"
                  >
                    <Check className="h-3 w-3 text-status-easy" />
                    {pendingCount > 0 ? "Kaydediliyor..." : "Cihaza Kaydedildi"}
                  </span>

                  {!compact ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleMetaQuickUpdate({ isPinned: !isPinned })}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition-colors",
                          isPinned
                            ? "bg-accent/15 text-accent"
                            : "bg-surface hover:text-ink",
                        )}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        {isPinned ? "Sabitli" : "Sabitle"}
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setCoverMenuOpen((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 font-semibold hover:text-ink"
                        >
                          <Palette className="h-3.5 w-3.5" />
                          Kapak
                        </button>
                        {coverMenuOpen ? (
                          <div className="absolute right-0 top-9 z-30 flex items-center gap-1.5 rounded-xl border border-line bg-surface-elevated p-2 shadow-card">
                            {(
                              [
                                "indigo",
                                "emerald",
                                "amber",
                                "rose",
                                "sky",
                                "violet",
                              ] as NoteCoverColor[]
                            ).map((c) => (
                              <button
                                key={c}
                                type="button"
                                aria-label={`${c} kapak rengi`}
                                onClick={() => {
                                  setCoverMenuOpen(false);
                                  void handleMetaQuickUpdate({ coverColor: c });
                                }}
                                className={cn(
                                  "h-6 w-6 rounded-full border border-white/25",
                                  COVER_DOT_CLASSES[c],
                                )}
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() => {
                                setCoverMenuOpen(false);
                                void handleMetaQuickUpdate({ coverColor: null });
                              }}
                              className="px-1.5 text-[11px] font-semibold text-ink-muted hover:text-ink"
                            >
                              Kaldır
                            </button>
                          </div>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDownloadMarkdown()}
                        className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 font-semibold hover:text-ink"
                      >
                        <Download className="h-3.5 w-3.5" />
                        .md İndir
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteDialogOpen(true)}
                        aria-label="Sayfayı sil"
                        className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 text-status-repeat hover:bg-status-repeat/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* İkon + Başlık */}
              <div className="flex items-start gap-3">
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Sayfa ikonu seç"
                    onClick={() => setEmojiMenuOpen((v) => !v)}
                    className={cn(
                      "flex items-center justify-center rounded-2xl bg-surface-elevated transition-transform hover:scale-105",
                      compact ? "h-10 w-10 text-xl" : "h-12 w-12 text-2xl",
                    )}
                  >
                    {icon}
                  </button>
                  {emojiMenuOpen ? (
                    <div className="absolute left-0 top-14 z-30 grid w-52 grid-cols-6 gap-1 rounded-2xl border border-line bg-surface-elevated p-2 shadow-card">
                      {EMOJI_PRESETS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            setEmojiMenuOpen(false);
                            void handleMetaQuickUpdate({ icon: em });
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-card"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Sayfa Başlığı..."
                    aria-label="Sayfa Başlığı"
                    className={cn(
                      "w-full bg-transparent font-extrabold tracking-tight text-ink placeholder:text-ink-muted focus:outline-none",
                      compact ? "text-xl" : "text-2xl sm:text-3xl",
                    )}
                  />

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {!compact && initialPage.notebookId ? (
                      <Link
                        href={`/notebooks/${initialPage.notebookId}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Kaynak Defteri: {initialPage.notebookTitle ?? "Aç"}
                      </Link>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setCardModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-ink-on hover:bg-accent-hover"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Kart Seti Yarat
                      {liveCandidates.length > 0 ? ` (${liveCandidates.length})` : ""}
                    </button>

                    {hasToggles ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleSelfTestMode(true)}
                          className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          Cevapları Gizle
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSelfTestMode(false)}
                          className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Cevapları Aç
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Bloklar Listesi */}
              <div className="mt-6 space-y-2">
                {blocks.map((block, index) => {
                  if (block.type === "NUMBERED_ITEM") {
                    numberedCounter += 1;
                  } else {
                    numberedCounter = 0;
                  }

                  return (
                    <NoteBlockRow
                      key={block.id}
                      block={block}
                      index={index}
                      totalBlocks={blocks.length}
                      numberedOrder={numberedCounter}
                      isFocused={focusedBlockId === block.id}
                      isSlashOpen={slashBlockId === block.id}
                      slashCommands={filteredSlashCommands}
                      slashActiveIdx={slashActiveIdx}
                      allPages={allPages}
                      dropPosition={
                        dropTarget?.index === index ? dropTarget.pos : null
                      }
                      onFocusBlock={setFocusedBlockId}
                      onRegisterRef={registerRef}
                      onContentInput={handleBlockContentInput}
                      onUpdateBlock={updateLocalBlock}
                      onKeyDown={handleBlockKeyDown}
                      onApplySlash={applySlashCommand}
                      onInsertAfter={insertDirectlyAfter}
                      onMoveBlock={handleMoveBlock}
                      onRemoveBlock={handleRemoveBlock}
                      onNavigateWikiLink={(t, m) => void handleNavigateWikiLink(t, m)}
                      onUploadImageFile={(f, bid) => void uploadAndAttachImage(f, bid)}
                      onDragStartBlock={handleDragStartBlock}
                      onDragOverBlock={handleDragOverBlock}
                      onDropOnBlock={handleDropOnBlock}
                      onDragEndBlock={handleDragEndBlock}
                    />
                  );
                })}
              </div>

              {/* Alt Hızlı Blok Ekleme Çubuğu */}
              <div className="mt-6 flex flex-wrap items-center gap-1.5 border-t border-line pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "PARAGRAPH",
                    )
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Metin
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "TOGGLE",
                      { collapsed: false, body: "" },
                    )
                  }
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                  Toggle
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "MATH",
                      {},
                      "\\frac{a}{b} = \\sqrt{x^2 + y^2}",
                    )
                  }
                >
                  <Sigma className="h-3.5 w-3.5" />
                  Formül
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "DIAGRAM",
                      { language: "mermaid" },
                      "graph LR\n  A[Girdi] --> B{İşlem}\n  B -->|Tamam| C((Sonuç))",
                    )
                  }
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Diyagram
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "WHITEBOARD",
                      { strokes: [] },
                      "Serbest Çizim",
                    )
                  }
                >
                  <PenTool className="h-3.5 w-3.5" />
                  Çizim Tahtası
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleInsertBlockAfter(
                      blocks[blocks.length - 1]?.id ?? null,
                      "DATABASE",
                      {
                        dbView: "kanban",
                        dbItems: [
                          {
                            id: `db_${Date.now().toString(36)}`,
                            title: "Yeni konu",
                            status: "TODO",
                            priority: "MEDIUM",
                            tag: "Ders",
                          },
                        ],
                      },
                      "Konu Takip Panosu",
                    )
                  }
                >
                  <Kanban className="h-3.5 w-3.5" />
                  Kanban
                </Button>
              </div>

              {/* Çift Yönlü Geri Bağlantılar (Backlinks) */}
              {initialPage.backlinks && initialPage.backlinks.length > 0 ? (
                <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                    <Link2 className="h-3.5 w-3.5 text-accent" />
                    Bu Sayfaya Bağlantı Veren Notlar ({initialPage.backlinks.length})
                  </h3>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {initialPage.backlinks.map((bl) => (
                      <button
                        key={bl.pageId}
                        type="button"
                        onClick={() => navigateToPage(bl.pageId)}
                        className="flex flex-col items-start rounded-xl border border-line bg-card p-3 text-left transition-colors hover:bg-card-hover"
                      >
                        <span className="text-xs font-bold text-ink">
                          {bl.icon} {bl.title}
                        </span>
                        <span className="mt-1 line-clamp-2 text-[11px] text-ink-muted">
                          {bl.excerpt}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        {/* Sağ: Otomatik İçindekiler (Table of Contents — TOC) */}
        {!compact && tocHeadings.length > 0 ? (
          <aside className="hidden xl:block">
            <Card className="sticky top-20 p-3.5">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <ListTree className="h-3.5 w-3.5 text-accent" />
                İçindekiler ({tocHeadings.length})
              </h3>
              <ul className="space-y-1 text-xs">
                {tocHeadings.map((h) => (
                  <li
                    key={h.id}
                    style={{ paddingLeft: `${(h.level - 1) * 10}px` }}
                  >
                    <button
                      type="button"
                      onClick={() => jumpToHeading(h.id)}
                      className="w-full truncate rounded-lg px-2 py-1 text-left text-ink-muted transition-colors hover:bg-card hover:text-ink"
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        ) : null}
      </div>

      {/* Yıkıcı Sayfa Silme Onay Penceresi */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Not Sayfasını Sil"
        description={
          initialPage.childPageCount > 0
            ? `"${title}" sayfası ve altındaki ${initialPage.childPageCount} alt sayfa kalıcı olarak silinecek. Bu işlem geri alınamaz.`
            : `"${title}" sayfası ve içindeki tüm bloklar kalıcı olarak silinecek. Bu işlem geri alınamaz.`
        }
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDeleteDialogOpen(false)}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            disabled={deletingPage}
            onClick={() => void handleConfirmDeletePage()}
            className="bg-status-repeat text-white hover:bg-status-repeat/90"
          >
            {deletingPage ? "Siliniyor..." : "Evet, Kalıcı Olarak Sil"}
          </Button>
        </div>
      </Dialog>

      {cardModalOpen ? (
        <FlashcardBuilderDialog
          open={cardModalOpen}
          onOpenChange={setCardModalOpen}
          pageId={initialPage.id}
          pageTitle={title}
          candidates={liveCandidates}
          onCreated={() => {
            if (onNavigatePageInSplit) {
              onNavigatePageInSplit(initialPage.id);
            } else {
              router.refresh();
            }
          }}
        />
      ) : null}
    </div>
  );
}
