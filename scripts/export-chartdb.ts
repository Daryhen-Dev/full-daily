import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Pool } from "pg";

interface ChartDbPayload {
  fk_info: Array<{
    schema: string;
    table: string;
    reference_schema: string;
    reference_table: string;
    [key: string]: unknown;
  }>;
  pk_info: Array<{ schema: string; table: string; [key: string]: unknown }>;
  columns: Array<{ schema: string; table: string; [key: string]: unknown }>;
  indexes: Array<{ schema: string; table: string; [key: string]: unknown }>;
  tables: Array<{ schema: string; table: string; [key: string]: unknown }>;
  views: Array<{ schema: string; [key: string]: unknown }>;
  check_constraints: Array<{
    schema: string;
    table: string;
    [key: string]: unknown;
  }>;
  custom_types: Array<{ schema: string; [key: string]: unknown }>;
  database_name: string;
  version: string;
}

const EXCLUDED_TABLES = new Set(["_prisma_migrations"]);

function copyToClipboard(text: string): boolean {
  try {
    if (process.platform === "win32") {
      const res = spawnSync("clip.exe", { input: text, encoding: "utf8" });
      return res.status === 0;
    }
    if (process.platform === "darwin") {
      const res = spawnSync("pbcopy", { input: text, encoding: "utf8" });
      return res.status === 0;
    }
    const res = spawnSync("xclip", ["-selection", "clipboard"], {
      input: text,
      encoding: "utf8",
    });
    return res.status === 0;
  } catch {
    return false;
  }
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in .env");
  }

  const targetSchema = process.argv[2]?.trim() || null;
  const sqlPath = path.join(process.cwd(), "scripts", "chartdb-export.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");

  const pool = new Pool({ connectionString });
  try {
    const result = await pool.query<{ metadata_json_to_import: string }>(sql);
    const rawJson = result.rows[0]?.metadata_json_to_import;
    if (!rawJson) {
      throw new Error("PostgreSQL returned no ChartDB metadata");
    }

    const parsed = JSON.parse(rawJson) as ChartDbPayload;

    const keepTable = (item: { schema: string; table: string }) => {
      if (EXCLUDED_TABLES.has(item.table)) return false;
      if (targetSchema && item.schema !== targetSchema) return false;
      return true;
    };

    const filtered: ChartDbPayload = {
      ...parsed,
      tables: parsed.tables.filter(keepTable),
      columns: parsed.columns.filter(keepTable),
      pk_info: parsed.pk_info.filter(keepTable),
      indexes: parsed.indexes.filter(keepTable),
      check_constraints: parsed.check_constraints.filter(keepTable),
      fk_info: parsed.fk_info.filter((fk) => {
        if (
          EXCLUDED_TABLES.has(fk.table) ||
          EXCLUDED_TABLES.has(fk.reference_table)
        ) {
          return false;
        }
        if (targetSchema) {
          return (
            fk.schema === targetSchema && fk.reference_schema === targetSchema
          );
        }
        return true;
      }),
      views: targetSchema
        ? parsed.views.filter((v) => v.schema === targetSchema)
        : parsed.views,
      custom_types: targetSchema
        ? parsed.custom_types.filter((t) => t.schema === targetSchema)
        : parsed.custom_types,
    };

    const outputFileName = targetSchema
      ? `chartdb-${targetSchema}.json`
      : "chartdb-import.json";
    const outputPath = path.join(process.cwd(), "docs", outputFileName);
    const jsonOutput = JSON.stringify(filtered, null, 2);

    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, jsonOutput, "utf8");

    const copied = copyToClipboard(jsonOutput);
    const schemas = [...new Set(filtered.tables.map((t) => t.schema))];

    console.log(`ChartDB export generated: ${outputPath}`);
    console.log(
      `Schemas: ${schemas.join(", ") || "(none)"} | Tables: ${filtered.tables.length} | Foreign Keys: ${filtered.fk_info.length}`
    );
    console.log(
      copied
        ? "Copied JSON to clipboard! Open http://localhost:8085 -> New Diagram -> PostgreSQL -> Paste (Ctrl+V)."
        : `Open ${outputPath}, copy its contents, and paste into http://localhost:8085.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("ChartDB export failed:", err);
  process.exit(1);
});
