import { it, expect, vi, afterEach } from "vitest";
import { DraftQueue } from "@/features/notes/draft-queue";
import type { NotePageDetail } from "@/features/notes/service";
const page = {
  editorId: "member",
  id: "page",
  title: "Başlık",
  blocks: [],
} as unknown as NotePageDetail;
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("Başka hesap veya sayfa, aynı cihazdaki taslağı alamaz", () => {
  vi.useFakeTimers();
  const write = vi.fn(async () => true),
    apply = vi.fn();
  const q = new DraftQueue(page, write, vi.fn());
  q.edit("title", "Yerel metin");
  new DraftQueue({ ...page, editorId: "other" }, write, vi.fn()).recover(apply);
  new DraftQueue({ ...page, id: "different" }, write, vi.fn()).recover(apply);
  expect(apply).not.toHaveBeenCalled();
  new DraftQueue(page, write, vi.fn()).recover(apply);
  expect(apply).toHaveBeenCalledWith("title", "Yerel metin");
});
it("Eski kayıt yanıtı daha yeni taslağı silmez ve hata sonrası yeniden kaydeder", async () => {
  vi.useFakeTimers();
  let complete!: (ok: boolean) => void;
  const write = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<boolean>((r) => {
          complete = r;
        }),
    )
    .mockResolvedValueOnce(false)
    .mockResolvedValue(true);
  const state = vi.fn();
  const q = new DraftQueue(page, write, state);
  q.edit("title", "İlk");
  q.flush();
  q.edit("title", "Son");
  complete(true);
  await Promise.resolve();
  expect(localStorage.length).toBe(1);
  await vi.advanceTimersByTimeAsync(400);
  expect(state).toHaveBeenLastCalledWith(1, true, false);
  q.flush();
  await vi.advanceTimersByTimeAsync(0);
  expect(write).toHaveBeenLastCalledWith("title", "Son");
  expect(state).toHaveBeenLastCalledWith(0, false, false);
  expect(localStorage.length).toBe(0);
});
it("Yeni sunucu kaydı taslakla sessizce değiştirilmez", () => {
  vi.useFakeTimers();
  const decide = vi.spyOn(window, "confirm").mockReturnValue(false);
  new DraftQueue(page, vi.fn(), vi.fn()).edit("title", "Eski taslak");
  const apply = vi.fn();
  new DraftQueue({ ...page, title: "Yeni başlık" }, vi.fn(), vi.fn()).recover(apply);
  expect(decide).toHaveBeenCalledOnce();
  expect(apply).not.toHaveBeenCalled();
});
