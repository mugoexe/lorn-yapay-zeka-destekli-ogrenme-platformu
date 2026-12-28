import { z } from "zod";

export const triggerAppUpgradeSchema = z
  .object({
    pullFromGithub: z.boolean().default(false),
  })
  .strict();

export const backupFileParamSchema = z
  .object({
    file: z
      .string()
      .regex(
        /^lorn-[a-z0-9-]+-[0-9]{14}-[a-f0-9]{6}\.db$/,
        "Geçersiz yedek dosya adı.",
      ),
  })
  .strict();
