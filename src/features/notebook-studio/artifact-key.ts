import crypto from "node:crypto";
import type { Options } from "@/server/ai/assessment";
export function artifactKey(
  type: string,
  fingerprint: string,
  settings?: Options,
  revision: "v3.6" | "v3.7" | "v3.8" = "v3.8",
) {
  const variant = type === "TEST" && settings ? settings.difficulty + "-" + settings.count : "";
  return crypto
    .createHash("sha256")
    .update(
      (type === "TEST" ? revision + "::" : "v3.6::") + type + "::" + variant + "::" + fingerprint,
    )
    .digest("hex");
}

// Keep earlier tests usable only with the same selected source versions.
export function matchesArtifact(
  hash: string,
  type: string,
  fingerprint: string,
  settings?: Options,
) {
  return (["v3.8", "v3.7", "v3.6"] as const).some(
    (revision) => artifactKey(type, fingerprint, settings, revision) === hash,
  );
}
