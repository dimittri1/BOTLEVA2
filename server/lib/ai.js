import { config } from "./config.js";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const QUOTA_OR_BILLING_PATTERN =
  /\b(quota|rate limit|resource[_\s-]*exhausted|billing|credit|credits|balance|payment|required|insufficient|exceeded|limit reached|prepay)\b/i;

function clampTemperature(value, fallback = 0.2) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }

  return Math.max(0, Math.min(numeric, 1));
}

function safeParseJson(input) {
  try {
    return JSON.parse(input);
  } catch {
    return null;
  }
}

function summarizeErrorBody(rawBody) {
  const parsed = safeParseJson(rawBody);
  if (parsed?.error?.message) {
    return String(parsed.error.message);
  }

  if (parsed?.error?.status) {
    return String(parsed.error.status);
  }

  if (parsed?.detail) {
    return String(parsed.detail);
  }

  return String(rawBody || "").replace(/\s+/g, " ").trim().slice(0, 600);
}

function isQuotaOrBillingError(status, rawBody) {
  if (status === 402 || status === 429) {
    return true;
  }

  return QUOTA_OR_BILLING_PATTERN.test(String(rawBody || ""));
}

function normalizeTextContent(content) {
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }

        if (item && typeof item === "object" && "text" in item) {
          return String(item.text || "");
        }

        return "";
      })
      .join("\n")
      .trim();
  }

  return String(content || "").trim();
}

function normalizeMessages({ systemInstruction = "", messages = [], prompt = "", injectSystemInstruction = false }) {
  const normalized = (messages || [])
    .map((message) => ({
      role: message?.role === "assistant" ? "assistant" : "user",
      content: normalizeTextContent(message?.content),
    }))
    .filter((message) => message.content);

  if (prompt && !normalized.length) {
    normalized.push({
      role: "user",
      content: String(prompt).trim(),
    });
  }

  if (systemInstruction && injectSystemInstruction) {
    const systemBlock = `INSTRUCOES DO SISTEMA:\n${String(systemInstruction).trim()}`;
    if (normalized[0]?.role === "user") {
      normalized[0] = {
        ...normalized[0],
        content: `${systemBlock}\n\n${normalized[0].content}`.trim(),
      };
    } else {
      normalized.unshift({
        role: "user",
        content: systemBlock,
      });
    }
  }

  return normalized;
}

function extractGeminiText(payload) {
  return (payload?.candidates?.[0]?.content?.parts || [])
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

function extractNvidiaText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }

        if (item?.type === "text") {
          return String(item.text || "");
        }

        return "";
      })
      .join("")
      .trim();
  }

  return "";
}

function estimateTokensFromText(...chunks) {
  const totalLength = chunks
    .map((chunk) => String(chunk || ""))
    .join(" ")
    .trim().length;

  return totalLength > 0 ? Math.ceil(totalLength / 4) : 0;
}

export class AiProviderError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "AiProviderError";
    this.provider = details.provider || "unknown";
    this.model = details.model || null;
    this.status = details.status ?? null;
    this.body = details.body || "";
    this.fallbackEligible = Boolean(details.fallbackEligible);
  }
}

async function callGemini(options) {
  if (!config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY nao configurada");
  }

  const model = options.model || config.geminiModel;
  const messages = normalizeMessages({ ...options, systemInstruction: "", injectSystemInstruction: false });
  const payload = {
    contents: messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    generationConfig: {
      temperature: clampTemperature(options.temperature, 0.2),
      maxOutputTokens: Number(options.maxTokens || 1024),
    },
  };

  if (options.responseMimeType) {
    payload.generationConfig.responseMimeType = options.responseMimeType;
  }

  if (options.systemInstruction) {
    payload.system_instruction = {
      parts: [{ text: String(options.systemInstruction).trim() }],
    };
  }

  const response = await fetch(
    `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );

  const rawBody = await response.text();
  if (!response.ok) {
    throw new AiProviderError(
      `Gemini API error (${response.status}): ${summarizeErrorBody(rawBody)}`,
      {
        provider: "gemini",
        model,
        status: response.status,
        body: rawBody,
        fallbackEligible: isQuotaOrBillingError(response.status, rawBody),
      },
    );
  }

  const data = safeParseJson(rawBody) || {};
  const text = extractGeminiText(data);
  if (!text) {
    throw new AiProviderError("Gemini nao retornou texto utilizavel", {
      provider: "gemini",
      model,
      status: response.status,
      body: rawBody,
      fallbackEligible: false,
    });
  }

  const usage = data?.usageMetadata || {};
  return {
    provider: "gemini",
    model,
    text,
    raw: data,
    usage: {
      promptTokens: Number(usage.promptTokenCount || 0) || null,
      outputTokens: Number(usage.candidatesTokenCount || 0) || null,
      totalTokens:
        Number(usage.totalTokenCount || 0) ||
        estimateTokensFromText(
          options.systemInstruction,
          JSON.stringify(messages),
          text,
        ),
    },
  };
}

async function callNvidia(options) {
  if (!config.nvidiaApiKey) {
    throw new Error("NVIDIA_API_KEY nao configurada");
  }

  const model = options.model || config.nvidiaModel;
  const messages = normalizeMessages({ ...options, systemInstruction: "", injectSystemInstruction: false });
  const payload = {
    model,
    messages: [
      ...(options.systemInstruction
        ? [{ role: "system", content: String(options.systemInstruction).trim() }]
        : []),
      ...messages.map((message) => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      })),
    ],
    temperature: clampTemperature(options.temperature, 0.2),
    max_tokens: Number(options.maxTokens || 1024),
  };

  const response = await fetch(NVIDIA_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.nvidiaApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const rawBody = await response.text();
  if (!response.ok) {
    throw new AiProviderError(
      `NVIDIA API error (${response.status}): ${summarizeErrorBody(rawBody)}`,
      {
        provider: "nvidia",
        model,
        status: response.status,
        body: rawBody,
        fallbackEligible: false,
      },
    );
  }

  const data = safeParseJson(rawBody) || {};
  const text = extractNvidiaText(data);
  if (!text) {
    throw new AiProviderError("NVIDIA nao retornou texto utilizavel", {
      provider: "nvidia",
      model,
      status: response.status,
      body: rawBody,
      fallbackEligible: false,
    });
  }

  return {
    provider: "nvidia",
    model,
    text,
    raw: data,
    usage: {
      promptTokens: Number(data?.usage?.prompt_tokens || 0) || null,
      outputTokens: Number(data?.usage?.completion_tokens || 0) || null,
      totalTokens:
        Number(data?.usage?.total_tokens || 0) ||
        estimateTokensFromText(
          options.systemInstruction,
          JSON.stringify(messages),
          text,
        ),
    },
  };
}

export async function generateWithGemini(options = {}) {
  return callGemini(options);
}

export async function generateWithNvidia(options = {}) {
  return callNvidia(options);
}

export async function generateAiText(options = {}) {
  const hasGemini = Boolean(config.geminiApiKey);
  const hasNvidia = Boolean(config.nvidiaApiKey);

  if (!hasGemini && !hasNvidia) {
    throw new Error("Nenhuma chave de IA configurada. Defina GEMINI_API_KEY ou NVIDIA_API_KEY.");
  }

  if (!hasGemini) {
    return callNvidia(options);
  }

  try {
    return await callGemini(options);
  } catch (error) {
    if (
      error instanceof AiProviderError &&
      error.provider === "gemini" &&
      error.fallbackEligible &&
      hasNvidia
    ) {
      const fallback = await callNvidia(options);
      return {
        ...fallback,
        fallbackFrom: "gemini",
        fallbackReason: error.message,
      };
    }

    throw error;
  }
}

export async function testConfiguredProviders(prompt = "Responda apenas com: ok") {
  const results = [];

  if (config.geminiApiKey) {
    try {
      const gemini = await callGemini({
        prompt,
        temperature: 0,
        maxTokens: 32,
      });
      results.push({
        provider: "gemini",
        ok: true,
        model: gemini.model,
        text: gemini.text,
      });
    } catch (error) {
      results.push({
        provider: "gemini",
        ok: false,
        error: error instanceof Error ? error.message : "Erro desconhecido",
      });
    }
  }

  if (config.nvidiaApiKey) {
    try {
      const nvidia = await callNvidia({
        prompt,
        temperature: 0,
        maxTokens: 32,
      });
      results.push({
        provider: "nvidia",
        ok: true,
        model: nvidia.model,
        text: nvidia.text,
      });
    } catch (error) {
      results.push({
        provider: "nvidia",
        ok: false,
        error: error instanceof Error ? error.message : "Erro desconhecido",
      });
    }
  }

  return results;
}
