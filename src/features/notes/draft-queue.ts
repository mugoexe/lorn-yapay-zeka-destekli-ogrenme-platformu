import type { NoteBlockItem, NotePageDetail } from "./service";
import { updateNoteBlockSchema } from "./schemas";

export type Change = string | Pick<NoteBlockItem, "type" | "content" | "props">;
type Draft = { value: Change; base: string; version: string };
export const fields = ({ type, content, props }: NoteBlockItem) => ({ type, content, props });

// One outstanding write per field. Only the matching acknowledgement removes a draft.
export class DraftQueue {
  private prefix: string;
  private changes = new Map<string, Draft>();
  private timers = new Map<string, number>();
  private writing = new Set<string>();
  private failed = new Set<string>();
  private volatile = new Set<string>();
  private base = new Map<string, string>();
  constructor(
    page: NotePageDetail,
    private write: (field: string, value: Change) => Promise<boolean>,
    private changed: (pending: number, failed: boolean, volatile: boolean) => void,
  ) {
    this.prefix = "lorn:note:1:" + page.editorId + ":" + page.id + ":";
    this.base.set("title", JSON.stringify(page.title));
    for (const block of page.blocks) this.base.set(block.id, JSON.stringify(fields(block)));
  }
  private emit() {
    this.changed(this.changes.size, this.failed.size > 0, this.volatile.size > 0);
  }
  private persist(key: string, draft: Draft) {
    try {
      localStorage.setItem(this.prefix + key, JSON.stringify(draft));
      this.volatile.delete(key);
    } catch {
      this.volatile.add(key);
    }
  }
  private clear(key: string, draft: Draft) {
    try {
      const raw = localStorage.getItem(this.prefix + key);
      if (raw && JSON.parse(raw).version === draft.version)
        localStorage.removeItem(this.prefix + key);
    } catch {
      /* Storage may be disabled. */
    }
  }
  edit(key: string, value: Change, original?: Change) {
    if (!this.base.has(key)) this.base.set(key, JSON.stringify(original ?? null));
    const draft = { base: this.base.get(key)!, value, version: crypto.randomUUID() };
    this.changes.set(key, draft);
    this.failed.delete(key);
    this.persist(key, draft);
    this.schedule(key);
    this.emit();
  }
  private schedule(key: string) {
    window.clearTimeout(this.timers.get(key));
    this.timers.set(
      key,
      window.setTimeout(() => this.save(key), 300),
    );
  }
  private async save(key: string) {
    window.clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const draft = this.changes.get(key);
    if (!draft || this.writing.has(key)) return;
    this.writing.add(key);
    let ok = false;
    try {
      ok = await this.write(key, draft.value);
    } catch {
      /* Keep the recovery copy. */
    }
    this.writing.delete(key);
    const current = this.changes.get(key);
    if (ok) this.base.set(key, JSON.stringify(draft.value));
    if (current === draft) {
      if (ok) this.discard(key);
      else {
        this.failed.add(key);
        this.emit();
      }
    } else if (current) {
      if (ok) {
        current.base = this.base.get(key)!;
        try {
          if (
            JSON.parse(localStorage.getItem(this.prefix + key) ?? "null")?.version ===
            current.version
          )
            this.persist(key, current);
        } catch {
          /* leave the latest draft intact */
        }
      }
      if (!this.timers.has(key)) void this.save(key);
    }
  }
  discard(key: string) {
    window.clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const draft = this.changes.get(key);
    if (draft) this.clear(key, draft);
    this.failed.delete(key);
    this.volatile.delete(key);
    this.changes.delete(key);
    this.emit();
  }
  discardAll() {
    for (const key of this.changes.keys()) this.discard(key);
  }
  flush = () => {
    for (const key of this.changes.keys()) void this.save(key);
  };
  recover(apply: (key: string, value: Change) => void) {
    for (const [key, base] of this.base) {
      if (this.changes.has(key)) continue;
      let draft: Draft;
      try {
        const data = JSON.parse(localStorage.getItem(this.prefix + key) ?? "null");
        if (!data || typeof data.version !== "string" || typeof data.base !== "string") continue;
        if (key === "title") {
          if (typeof data.value !== "string" || !data.value.trim()) continue;
        } else if (
          !data.value?.type ||
          typeof data.value.content !== "string" ||
          !data.value.props ||
          !updateNoteBlockSchema.safeParse({ ...data.value, blockId: key }).success
        )
          continue;
        draft = data;
      } catch {
        continue;
      }
      if (JSON.stringify(draft.value) === base) {
        this.clear(key, draft);
        continue;
      }
      if (
        draft.base !== base &&
        !window.confirm(
          "Bu not başka bir oturumda değişmiş. Yerel taslağı geri yüklemek istiyor musunuz? İptal ederseniz mevcut kayıt korunur ve bu taslak silinir.",
        )
      ) {
        this.clear(key, draft);
        continue;
      }
      this.changes.set(key, draft);
      apply(key, draft.value);
      this.schedule(key);
    }
    this.emit();
  }
}
