type QueryValue = string | number | boolean | null | undefined;

interface EmbedQuery {
  theme?: string;
  defaultMode?: string;
  allowedModes?: string[] | string;
  extend?: boolean | string;
  v?: string | number;
  r?: string | number;
  s?: string | number;
  preview?: boolean;
  [key: string]: QueryValue | string[] | undefined;
}

interface BotLevaRuntimeConfig {
  requestOrigin?: string;
  publicAppUrl?: string;
  publicEmbedUrl?: string;
}

declare global {
  interface Window {
    __BOTLEVA_RUNTIME__?: BotLevaRuntimeConfig;
  }
}

function trimTrailingSlashes(value: string) {
  return value.replace(/\/+$/, "");
}

function getRuntimeConfig(): BotLevaRuntimeConfig | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.__BOTLEVA_RUNTIME__ || null;
}

export function getAppOrigin() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return trimTrailingSlashes(window.location.origin);
  }

  const runtimeOrigin = String(getRuntimeConfig()?.requestOrigin || "").trim();
  if (runtimeOrigin) {
    return trimTrailingSlashes(runtimeOrigin);
  }

  const configured = String(import.meta.env.VITE_PUBLIC_APP_URL || "").trim();
  if (configured) {
    return trimTrailingSlashes(configured);
  }

  return "http://localhost:3000";
}

export function getPublicEmbedOrigin() {
  const runtimeConfigured = String(getRuntimeConfig()?.publicEmbedUrl || "").trim();
  if (runtimeConfigured) {
    return trimTrailingSlashes(runtimeConfigured);
  }

  const configured = String(import.meta.env.VITE_PUBLIC_EMBED_URL || "").trim();
  if (configured) {
    return trimTrailingSlashes(configured);
  }

  const publicAppUrl = String(getRuntimeConfig()?.publicAppUrl || "").trim();
  if (publicAppUrl) {
    return trimTrailingSlashes(publicAppUrl);
  }

  const configuredAppUrl = String(import.meta.env.VITE_PUBLIC_APP_URL || "").trim();
  if (configuredAppUrl) {
    return trimTrailingSlashes(configuredAppUrl);
  }

  return getAppOrigin();
}

function buildQuery(query: EmbedQuery = {}) {
  const params = new URLSearchParams();

  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue == null || rawValue === "") {
      continue;
    }

    if (Array.isArray(rawValue)) {
      if (rawValue.length) {
        params.set(key, rawValue.join(","));
      }
      continue;
    }

    params.set(key, String(rawValue));
  }

  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

export function buildAppUrl(path: string, query: EmbedQuery = {}) {
  const safePath = path.startsWith("/") ? path : `/${path}`;
  return `${getAppOrigin()}${safePath}${buildQuery(query)}`;
}

export function buildPublicAppUrl(path: string, query: EmbedQuery = {}) {
  const safePath = path.startsWith("/") ? path : `/${path}`;
  return `${getPublicEmbedOrigin()}${safePath}${buildQuery(query)}`;
}

export function buildEmbedUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildAppUrl(`/embed/${chatbotId}`, query);
}

export function buildInlineUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildAppUrl(`/inline/${chatbotId}`, query);
}

export function buildTestUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildAppUrl(`/test/${chatbotId}`, query);
}

export function buildPublicEmbedUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildPublicAppUrl(`/embed/${chatbotId}`, query);
}

export function buildPublicInlineUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildPublicAppUrl(`/inline/${chatbotId}`, query);
}

export function buildPublicTestUrl(chatbotId: string, query: EmbedQuery = {}) {
  return buildPublicAppUrl(`/test/${chatbotId}`, query);
}

export function buildWidgetEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<script src="${buildAppUrl("/embed.js")}"><\\/script>
<iframe src="${buildEmbedUrl(chatbotId, query)}" frameborder="0" allowtransparency="true" style="border: none; position: fixed; bottom: 0; right: 0; width: 120px; height: 120px; z-index: 9999; background: transparent; overflow: visible;">
</iframe>`;
}

export function buildStandardEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<iframe 
  src="${buildEmbedUrl(chatbotId, query)}"
  width="500" 
  height="600" 
  frameborder="0"
  style="border: 1px solid #e2e8f0; border-radius: 8px;">
</iframe>`;
}

export function buildInlineEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<iframe 
  src="${buildInlineUrl(chatbotId, query)}" 
  frameborder="0" 
  style="width: 100%; height: 500px; min-height: 400px; border: none; border-radius: 8px;">
</iframe>`;
}

export function buildPublicWidgetEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<script src="${buildPublicAppUrl("/embed.js")}"><\\/script>
<iframe src="${buildPublicEmbedUrl(chatbotId, query)}" frameborder="0" allowtransparency="true" style="border: none; position: fixed; bottom: 0; right: 0; width: 120px; height: 120px; z-index: 9999; background: transparent; overflow: visible;">
</iframe>`;
}

export function buildPublicStandardEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<iframe 
  src="${buildPublicEmbedUrl(chatbotId, query)}"
  width="500" 
  height="600" 
  frameborder="0"
  style="border: 1px solid #e2e8f0; border-radius: 8px;">
</iframe>`;
}

export function buildPublicInlineEmbedCode(chatbotId: string, query: EmbedQuery = {}) {
  return `<iframe 
  src="${buildPublicInlineUrl(chatbotId, query)}" 
  frameborder="0" 
  style="width: 100%; height: 500px; min-height: 400px; border: none; border-radius: 8px;">
</iframe>`;
}
