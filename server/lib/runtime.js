import { config } from "./config.js";

function trimTrailingSlashes(value) {
  return String(value || "").replace(/\/+$/, "");
}

function getRequestProtocol(req) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim();

  if (forwardedProto) {
    return forwardedProto;
  }

  if (req.protocol) {
    return req.protocol;
  }

  return req.socket?.encrypted ? "https" : "http";
}

function getRequestHost(req) {
  const forwardedHost = String(req.headers["x-forwarded-host"] || "")
    .split(",")[0]
    .trim();

  if (forwardedHost) {
    return forwardedHost;
  }

  return String(req.headers.host || "").trim();
}

export function getRequestOrigin(req) {
  const host = getRequestHost(req);
  if (!host) {
    return "";
  }

  return `${getRequestProtocol(req)}://${host}`;
}

export function getRuntimeConfig(req) {
  const requestOrigin = trimTrailingSlashes(getRequestOrigin(req));
  const publicAppUrl = trimTrailingSlashes(config.publicAppUrl) || requestOrigin;
  const publicEmbedUrl =
    trimTrailingSlashes(config.publicEmbedUrl) ||
    trimTrailingSlashes(config.publicAppUrl) ||
    requestOrigin;

  return {
    requestOrigin,
    publicAppUrl,
    publicEmbedUrl,
  };
}
