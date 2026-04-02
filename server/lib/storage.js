import fs from "node:fs/promises";
import path from "node:path";
import mime from "mime-types";
import { config } from "./config.js";

function sanitizeSegment(value) {
  return value
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .join("/");
}

export function getBucketRoot(bucket) {
  return path.join(config.storageRoot, sanitizeSegment(bucket));
}

export function getStorageFilePath(bucket, filePath) {
  return path.join(getBucketRoot(bucket), sanitizeSegment(filePath));
}

export async function ensureStoragePath(bucket, filePath) {
  const fullPath = getStorageFilePath(bucket, filePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  return fullPath;
}

export function getPublicStorageUrl(bucket, filePath) {
  const safeBucket = sanitizeSegment(bucket);
  const safePath = sanitizeSegment(filePath);
  return `/storage/public/${safeBucket}/${safePath}`;
}

export async function saveUploadedFile(bucket, filePath, buffer) {
  const destination = await ensureStoragePath(bucket, filePath);
  await fs.writeFile(destination, buffer);
  return {
    filePath: destination,
    publicUrl: getPublicStorageUrl(bucket, filePath),
  };
}

export function getMimeType(filePath) {
  return mime.lookup(filePath) || "application/octet-stream";
}
