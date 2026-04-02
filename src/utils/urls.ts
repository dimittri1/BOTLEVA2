function trimTrailingSlashes(value: string) {
  return value.replace(/\/+$/, "");
}

export function resolveAppAssetUrl(value?: string | null) {
  const rawValue = String(value || "").trim();
  if (!rawValue) {
    return "";
  }

  if (
    rawValue.startsWith("data:") ||
    rawValue.startsWith("blob:") ||
    rawValue.startsWith("/")
  ) {
    return rawValue;
  }

  try {
    const parsed = new URL(rawValue);
    if (parsed.pathname.startsWith("/storage/public/") && typeof window !== "undefined") {
      return `${trimTrailingSlashes(window.location.origin)}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    return rawValue;
  }

  return rawValue;
}
