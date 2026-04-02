import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { config } from "./config.js";

const execFileAsync = promisify(execFile);
const { Client } = pg;

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function waitForDatabase(maxAttempts = 60) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const client = new Client({ connectionString: config.databaseUrl });

    try {
      await client.connect();
      await client.query("select 1");
      await client.end();
      return;
    } catch (error) {
      await client.end().catch(() => {});

      if (attempt === maxAttempts) {
        throw new Error(`PostgreSQL indisponível após ${maxAttempts} tentativas: ${error.message}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

async function databaseHasCriticalTables() {
  const client = new Client({ connectionString: config.databaseUrl });

  try {
    await client.connect();
    const result = await client.query(
      "select to_regclass('public.usuarios') is not null as has_usuarios, to_regclass('public.chatbots') is not null as has_chatbots",
    );
    const row = result.rows[0] || {};
    return row.has_usuarios && row.has_chatbots;
  } finally {
    await client.end().catch(() => {});
  }
}

async function runRestoreWithPsql() {
  await fs.mkdir(path.dirname(config.restoreLog), { recursive: true });

  const shellScript = `gunzip -c "$DUMP_FILE" | psql -v ON_ERROR_STOP=1 "$DATABASE_URL" >"$RESTORE_LOG" 2>&1`;

  try {
    await execFileAsync(
      "/bin/sh",
      ["-lc", shellScript],
      {
        env: {
          ...process.env,
          DATABASE_URL: config.databaseUrl,
          DUMP_FILE: config.dumpFile,
          RESTORE_LOG: config.restoreLog,
        },
      },
    );
  } catch (error) {
    const restoreLog = await fs.readFile(config.restoreLog, "utf8").catch(() => "");
    const restoreSummary = restoreLog.split(/\r?\n/).filter(Boolean).slice(-20).join("\n");
    throw new Error(
      [
        "[bootstrap-db] restore falhou",
        restoreSummary && "Trecho final do restore.log:",
        restoreSummary,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  }
}

export async function bootstrapDatabase() {
  if (!config.autoRestoreDatabaseDump) {
    return;
  }

  if (!config.databaseUrl) {
    console.warn("[bootstrap-db] DATABASE_URL ausente; restore automático ignorado");
    return;
  }

  if (!(await fileExists(config.dumpFile))) {
    console.warn("[bootstrap-db] dump não encontrado; restore automático ignorado", config.dumpFile);
    return;
  }

  console.log("[bootstrap-db] aguardando PostgreSQL para verificar restore...");
  await waitForDatabase();

  if (await databaseHasCriticalTables()) {
    console.log("[bootstrap-db] banco já inicializado; restore automático ignorado");
    return;
  }

  console.log("[bootstrap-db] banco vazio; restaurando dump inicial...");
  await runRestoreWithPsql();

  if (!(await databaseHasCriticalTables())) {
    throw new Error(
      "[bootstrap-db] restore concluído, mas as tabelas críticas não foram encontradas",
    );
  }

  console.log("[bootstrap-db] restore concluído com sucesso");
}
