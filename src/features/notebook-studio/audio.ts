import { artifactKey } from "./artifact-key";
import { pronounce } from "./pronounce";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { AppError, assertNotebookReadAccess } from "@/server/auth/guards";
import type { AuthenticatedActor } from "@/server/auth";
import { studioAudioOverviewOutputSchema } from "@/server/ai/schemas/studio";
import { checkRateLimit } from "@/server/security/rate-limit";
const run = promisify(execFile);
let jobs = 0;
export async function podcast(
  id: string,
  actor: AuthenticatedActor,
  signal?: AbortSignal,
  voice: "piper" | "classic" = "classic",
) {
  const item = await db.studioArtifact.findFirst({
    where: { id, userId: actor.id, artifactType: "AUDIO_OVERVIEW" },
  });
  if (!item) throw new AppError(404, "NOT_FOUND", "Sesli özet bulunamadı.");
  await assertNotebookReadAccess(item.notebookId, actor);
  const sources = await db.notebookSource.findMany({
    where: { notebookId: item.notebookId, isSelected: true },
    orderBy: { id: "asc" },
    select: { id: true, contentHash: true },
  });
  const fingerprint = sources.map((s) => s.id + ":" + s.contentHash).join("|");
  const hash = artifactKey("AUDIO_OVERVIEW", fingerprint);
  const previous = createHash("sha256")
    .update("v3.5::AUDIO_OVERVIEW::" + fingerprint)
    .digest("hex");
  if (!sources.length || ![hash, previous].includes(item.sourceHash))
    throw new AppError(409, "STALE", "Kaynak seçimi değişti. Yeni bir sesli özet oluşturun.");
  if (jobs >= 2 || !checkRateLimit("audio:" + actor.id, 6, 60000).allowed)
    throw new AppError(429, "LIMIT", "Ses üretimi meşgul. Biraz sonra tekrar deneyin.");
  const data = studioAudioOverviewOutputSchema.parse(JSON.parse(item.contentJson));
  jobs++;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(path.join(tmpdir(), "lorn-audio-"));
    const opts = {
      cwd: dir,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(60000)])
        : AbortSignal.timeout(60000),
      timeout: 20000,
    };
    const list = [];
    if (voice === "piper") {
      const script = path.join(process.env.LORN_APP_ROOT ?? process.cwd(), "scripts", "narrate.py");
      const turns = data.turns.map((t) => ({
        speaker: t.speaker,
        text: pronounce(t.text)
          .replace(/[<>[\]\u0000]/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      }));
      await writeFile(path.join(dir, "speech.json"), JSON.stringify(turns));
      try {
        await run("python3", ["-I", script], { ...opts, timeout: 55000, maxBuffer: 256000 });
      } catch {
        throw new AppError(
          503,
          "VOICE",
          "Piper sesi hazırlanamadı. İki sesli klasik seçeneği deneyin.",
        );
      }
      for (const i of turns.keys()) list.push("file '" + i + ".wav'");
    } else
      for (const [i, turn] of data.turns.entries()) {
        const narrator = turn.speaker === "ANLATICI";
        await writeFile(
          path.join(dir, "turn.txt"),
          pronounce(turn.text).replace(/[<>\[\]\u0000]/g, " "),
        );
        await run(
          "espeak-ng",
          [
            "-v",
            narrator ? "tr+m3" : "tr+f3",
            "-s",
            narrator ? "147" : "162",
            "-w",
            i + ".wav",
            "-f",
            "turn.txt",
          ],
          opts,
        );
        list.push("file '" + i + ".wav'");
      }
    await writeFile(path.join(dir, "list.txt"), list.join("\n"));
    await run(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-nostdin",
        "-f",
        "concat",
        "-safe",
        "1",
        "-i",
        "list.txt",
        "-af",
        "loudnorm=I=-17:TP=-2:LRA=8",
        "-ar",
        "24000",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "96k",
        "ders.mp3",
      ],
      opts,
    );
    return await readFile(path.join(dir, "ders.mp3"));
  } finally {
    jobs--;
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}
