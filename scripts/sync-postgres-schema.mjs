import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const sqliteSchemaPath = path.join(rootDir, "prisma", "schema.prisma");
const pgSchemaPath = path.join(rootDir, "prisma", "schema.postgresql.prisma");

const raw = fs.readFileSync(sqliteSchemaPath, "utf8");
const converted = raw
  .replace(
    "// LORN — Prisma Veri Modeli (Yerel: SQLite | Üretim Faz 10: PostgreSQL 16)",
    "// LORN — PostgreSQL 16 Üretim Prisma Veri Modeli (Otomatik Senkronize)",
  )
  .replace('provider = "sqlite"', 'provider = "postgresql"');

fs.writeFileSync(pgSchemaPath, converted, "utf8");
console.log("[LORN] prisma/schema.postgresql.prisma başarıyla senkronize edildi.");
