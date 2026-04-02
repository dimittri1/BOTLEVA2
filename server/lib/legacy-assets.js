import fs from "node:fs/promises";
import { config } from "./config.js";
import { query } from "./database.js";
import { getPublicStorageUrl, getStorageFilePath, saveUploadedFile } from "./storage.js";

const FALLBACK_ICON_URL = "/chatbot-placeholder.svg";

function parseLegacyStorageUrl(url) {
  if (!url || !String(url).startsWith(config.legacySupabaseUrl)) {
    return null;
  }

  const marker = "/storage/v1/object/public/";
  const index = url.indexOf(marker);
  if (index === -1) return null;

  const relative = url.slice(index + marker.length);
  const [bucket, ...pathParts] = relative.split("/");
  if (!bucket || pathParts.length === 0) return null;

  return {
    bucket,
    filePath: pathParts.join("/"),
  };
}

export async function migrateLegacyAssets() {
  const result = await query(`
    SELECT id, icone_url
    FROM public.chatbots
    WHERE icone_url IS NOT NULL
      AND icone_url <> ''
  `);

  let migrated = 0;
  let fallbackApplied = 0;
  let failed = 0;

  for (const row of result.rows) {
    const parsed = parseLegacyStorageUrl(row.icone_url);
    if (!parsed) {
      continue;
    }

    try {
      const localPath = getStorageFilePath(parsed.bucket, parsed.filePath);
      const existingLocalFile = await fs
        .access(localPath)
        .then(() => true)
        .catch(() => false);

      if (existingLocalFile) {
        await query(
          `UPDATE public.chatbots SET icone_url = $1 WHERE id = $2`,
          [getPublicStorageUrl(parsed.bucket, parsed.filePath), row.id],
        );

        migrated += 1;
        continue;
      }

      const response = await fetch(row.icone_url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      const saved = await saveUploadedFile(parsed.bucket, parsed.filePath, buffer);

      await query(
        `UPDATE public.chatbots SET icone_url = $1 WHERE id = $2`,
        [saved.publicUrl, row.id],
      );

      migrated += 1;
    } catch (error) {
      try {
        await query(
          `UPDATE public.chatbots SET icone_url = $1 WHERE id = $2`,
          [FALLBACK_ICON_URL, row.id],
        );
        fallbackApplied += 1;
      } catch (updateError) {
        failed += 1;
        console.error("[legacy-assets] failed", row.icone_url, error);
        console.error("[legacy-assets] fallback failed", row.id, updateError);
      }
    }
  }

  return { migrated, fallbackApplied, failed };
}
