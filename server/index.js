import cors from "cors";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import { fileURLToPath } from "node:url";

import { config } from "./lib/config.js";
import { bootstrapDatabase } from "./lib/bootstrap-db.js";
import { callRpc, executeQuery, getMetadata } from "./lib/database.js";
import { functionHandlers } from "./functions/index.js";
import { migrateLegacyAssets } from "./lib/legacy-assets.js";
import { getRuntimeConfig } from "./lib/runtime.js";
import {
  getMimeType,
  getPublicStorageUrl,
  getStorageFilePath,
  saveUploadedFile,
} from "./lib/storage.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage() });

function applyStaticCacheHeaders(res, filePath) {
  const normalized = String(filePath || "").replace(/\\/g, "/");

  if (
    normalized.endsWith("/index.html") ||
    normalized.endsWith(".html") ||
    normalized.endsWith("/embed.js")
  ) {
    res.set("Cache-Control", "no-store");
  }
}

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", async (_req, res) => {
  try {
    await getMetadata();
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/runtime", (req, res) => {
  res.set("Cache-Control", "no-store");
  return res.json({
    data: getRuntimeConfig(req),
    error: null,
  });
});

app.get("/api/runtime.js", (req, res) => {
  res.type("application/javascript");
  res.set("Cache-Control", "no-store");
  return res.send(
    `window.__BOTLEVA_RUNTIME__ = ${JSON.stringify(getRuntimeConfig(req))};`,
  );
});

app.post("/api/db/query", async (req, res) => {
  try {
    const result = await executeQuery(req.body || {});
    return res.json({ data: result.data, error: null, count: result.count ?? null });
  } catch (error) {
    return res.status(400).json({
      data: null,
      error: { message: error.message || "Erro ao executar query" },
      count: null,
    });
  }
});

app.post("/api/rpc/:name", async (req, res) => {
  try {
    const result = await callRpc(req.params.name, req.body || {});
    return res.json(result);
  } catch (error) {
    return res
      .status(400)
      .json({ data: null, error: { message: error.message || "Erro RPC" } });
  }
});

app.post("/api/functions/:name", async (req, res) => {
  const handler = functionHandlers[req.params.name];
  if (!handler) {
    return res.status(404).json({ error: "Function not found" });
  }

  return handler(req, res);
});

app.post("/api/storage/upload/:bucket", upload.single("file"), async (req, res) => {
  try {
    const bucket = req.params.bucket;
    const filePath = String(req.query.path || "");
    if (!req.file || !filePath) {
      return res.status(400).json({ error: "Upload inválido" });
    }

    const saved = await saveUploadedFile(bucket, filePath, req.file.buffer);
    return res.json({
      data: {
        path: filePath,
        fullPath: saved.filePath,
        publicUrl: saved.publicUrl,
      },
      error: null,
    });
  } catch (error) {
    return res.status(500).json({ data: null, error: { message: error.message } });
  }
});

app.get("/storage/public/:bucket/*path", async (req, res) => {
  try {
    const { bucket } = req.params;
    const filePath = Array.isArray(req.params.path)
      ? req.params.path.join("/")
      : req.params.path;
    const fullPath = getStorageFilePath(bucket, filePath);
    await fs.access(fullPath);
    res.type(getMimeType(fullPath));
    return res.sendFile(fullPath);
  } catch (_error) {
    return res.status(404).send("Not found");
  }
});

app.get("/api/storage/public-url/:bucket", (req, res) => {
  const filePath = String(req.query.path || "");
  return res.json({
    data: {
      publicUrl: getPublicStorageUrl(req.params.bucket, filePath),
    },
    error: null,
  });
});

if (
  await fs
    .access(config.publicDir)
    .then(() => true)
    .catch(() => false)
) {
  app.use(
    express.static(config.publicDir, {
      setHeaders: applyStaticCacheHeaders,
    }),
  );
}

if (
  await fs
    .access(config.distDir)
    .then(() => true)
    .catch(() => false)
) {
  app.use(
    express.static(config.distDir, {
      setHeaders: applyStaticCacheHeaders,
    }),
  );
  app.use(async (req, res, next) => {
    if (
      req.path.startsWith("/api") ||
      req.path.startsWith("/storage") ||
      req.path.startsWith("/uploads")
    ) {
      return next();
    }

    res.set("Cache-Control", "no-store");
    return res.sendFile(path.join(config.distDir, "index.html"));
  });
}

await bootstrapDatabase();

app.listen(config.port, config.host, () => {
  console.log(`[server] running on ${config.host}:${config.port}`);
  console.log(`[server] root ${path.resolve(__dirname, "..")}`);
});

if (config.autoMigrateLegacyAssets) {
  migrateLegacyAssets()
    .then((result) => {
      console.log("[legacy-assets] migration finished", result);
    })
    .catch((error) => {
      console.error("[legacy-assets] migration failed", error);
    });
}
