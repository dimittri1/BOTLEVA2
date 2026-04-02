import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..");
const projectRoot = path.resolve(serverRoot, "..");

function getDefaultDataPath(directoryName) {
  if (projectRoot === "/app") {
    return path.join("/app", "data", directoryName);
  }

  return path.join(projectRoot, "docker-data", directoryName);
}

function readEnvValue(...keys) {
  for (const key of keys) {
    const rawValue = process.env[key];
    if (typeof rawValue !== "string") {
      continue;
    }

    const trimmed = rawValue.trim();
    if (!trimmed) {
      continue;
    }

    return trimmed.replace(/^['"]+|['"]+$/g, "");
  }

  return "";
}

function readBooleanEnv(key, defaultValue = false) {
  const rawValue = process.env[key];
  if (typeof rawValue !== "string") {
    return defaultValue;
  }

  const normalized = rawValue.trim().toLowerCase();
  if (!normalized) {
    return defaultValue;
  }

  return ["1", "true", "yes", "on"].includes(normalized);
}

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  host: readEnvValue("HOST") || "0.0.0.0",
  port: Number(process.env.PORT || 3000),
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://botleva_admin:botleva_local_123@localhost:5432/postgres",
  publicAppUrl: readEnvValue("PUBLIC_APP_URL").replace(/\/+$/, ""),
  publicEmbedUrl: readEnvValue("PUBLIC_EMBED_URL").replace(/\/+$/, ""),
  legacySupabaseUrl:
    (process.env.LEGACY_SUPABASE_URL ||
      "https://fcihtnwznstlywynkycx.supabase.co").replace(/\/+$/, ""),
  storageRoot: process.env.STORAGE_ROOT || getDefaultDataPath("storage"),
  uploadsRoot: process.env.UPLOADS_ROOT || getDefaultDataPath("uploads"),
  dumpFile:
    process.env.DUMP_FILE ||
    path.join(projectRoot, "Banco de dados", "db_cluster-11-02-2026@14-28-52.backup (1).gz"),
  restoreLog:
    process.env.RESTORE_LOG ||
    (projectRoot === "/app"
      ? path.join("/app", "data", "restore.log")
      : path.join(projectRoot, "docker-data", "restore.log")),
  autoRestoreDatabaseDump: readBooleanEnv("AUTO_RESTORE_DATABASE_DUMP", projectRoot === "/app"),
  publicDir: path.join(projectRoot, "public"),
  distDir: path.join(projectRoot, "dist"),
  projectRoot,
  geminiApiKey: readEnvValue("GEMINI_API_KEY", "GOOGLE_API_KEY", "GEMINI"),
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash-lite",
  nvidiaApiKey: readEnvValue("NVIDIA_API_KEY", "NVIDIA"),
  nvidiaModel: process.env.NVIDIA_MODEL || "meta/llama-3.1-8b-instruct",
  autoMigrateLegacyAssets: String(process.env.AUTO_MIGRATE_LEGACY_ASSETS || "false") === "true",
};
