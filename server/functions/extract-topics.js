import { generateAiText } from "../lib/ai.js";
import { createInternalClient } from "../lib/internal-client.js";

const TECH_BANNED = /\b(erro|fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https|exception)\b/i;
const META_BANNED = /\b(mensagem inicial|saudaç)\b/i;

function sanitizeText(input) {
  return String(input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(TECH_BANNED, " ")
    .replace(/\[ERRO[^\]]*\][^\n]*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isErrorResponse(response) {
  const text = String(response || "").toLowerCase();
  return text.startsWith("[erro") || text.includes("n8n endpoint error") || text.includes("error status");
}

function isInvalidTema(topic) {
  const normalized = String(topic || "").replace(/\s+/g, " ").trim().toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean);
  if (!normalized || words.length < 2) return true;
  if (TECH_BANNED.test(normalized) || META_BANNED.test(normalized)) return true;

  return [/^<[^>]+>$/, /<[^>]+>/, /^#[a-f0-9]{3,6};?$/i, /^style$/i, /^font[-_]/i, /^color$/i, /^www\./i, /^\d+$/].some((pattern) =>
    pattern.test(normalized),
  );
}

function safeJsonExtract(text) {
  const cleaned = String(text || "").replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function buildFallbackTopics(logs) {
  const themePatterns = {};
  const intents = [
    { pattern: /pag|preç|valor|cobr|fatura|kz|cartão|transfer/i, theme: "Dúvidas sobre pagamentos" },
    { pattern: /agend|marca|reserv|horár|consulta/i, theme: "Agendamento de consultas" },
    { pattern: /orçament|cotação|proposta/i, theme: "Solicitar um orçamento" },
    { pattern: /email|e-mail|contacto|contato/i, theme: "Solicitação de contacto" },
    { pattern: /produto|serviç|plano|pacote|soluç/i, theme: "Informações sobre serviços" },
    { pattern: /empresa|quem são|sobre vocês|drakoyuda/i, theme: "Saber mais sobre a empresa" },
    { pattern: /ajud|suport|dúvida|duvida|como faço/i, theme: "Esclarecer dúvidas e orientações" },
  ];

  for (const log of logs) {
    const userText = sanitizeText(log.mensagem || "").toLowerCase();
    const botText = isErrorResponse(log.resposta) ? "" : sanitizeText(log.resposta || "").toLowerCase();
    const text = `${userText} ${botText}`.trim();
    if (!text) continue;

    for (const { pattern, theme } of intents) {
      if (pattern.test(text)) {
        themePatterns[theme] = (themePatterns[theme] || 0) + 1;
      }
    }
  }

  return Object.entries(themePatterns)
    .sort((a, b) => b[1] - a[1])
    .map(([tema, contagem]) => ({ tema, contagem }))
    .filter((topic) => !isInvalidTema(topic.tema))
    .slice(0, 10);
}

export async function extractTopics(req, res) {
  try {
    const { chatbotId, forceRefresh = false } = req.body || {};
    if (!chatbotId) {
      return res.status(400).json({ error: "chatbotId é obrigatório" });
    }

    const supabase = createInternalClient();

    if (forceRefresh) {
      const { error } = await supabase.from("chatbot_temas").delete().eq("chatbot_id", chatbotId);
      if (error) throw new Error(error.message);
    }

    const since = new Date();
    since.setDate(since.getDate() - 31);

    const { data: logs, error: logsError } = await supabase
      .from("logs_chatbot")
      .select("mensagem, resposta, criado_em, sessao_id")
      .eq("chatbot_id", chatbotId)
      .gte("criado_em", since.toISOString())
      .order("criado_em", { ascending: false })
      .limit(900);

    if (logsError) throw new Error(logsError.message);

    const rows = logs || [];
    if (rows.length === 0) {
      return res.json({
        topics: [],
        message: "Não há conversas suficientes para extrair temas",
      });
    }

    let topics = [];
    try {
      const conversationSample = rows
        .slice(0, 160)
        .map((log) => {
          const userText = sanitizeText(log.mensagem || "").slice(0, 220);
          const botText = isErrorResponse(log.resposta) ? "" : sanitizeText(log.resposta || "").slice(0, 220);
          return `Usuário: ${userText}\nBot: ${botText}`;
        })
        .join("\n---\n");

      const aiResult = await generateAiText({
        systemInstruction: `Você extrai TEMAS REAIS (intenções/assuntos) de conversas.
Retorne APENAS JSON válido no formato {"topics":[{"tema":"...","contagem":12}]}.`,
        prompt: `Extraia temas significativos destas conversas:\n\n${conversationSample}`,
        temperature: 0.2,
        maxTokens: 700,
        responseMimeType: "application/json",
      });

      const parsed = safeJsonExtract(aiResult.text);
      if (parsed) {
        topics = (parsed.topics || [])
          .map((topic) => ({
            tema: String(topic.tema || "").replace(/\s+/g, " ").trim(),
            contagem: Math.max(1, Number(topic.contagem) || 1),
          }))
          .filter((topic) => !isInvalidTema(topic.tema));
      }
    } catch (error) {
      console.error("[extract-topics] ai error", error);
    }

    const fallbackTopics = buildFallbackTopics(rows);
    if (topics.length === 0) {
      topics = fallbackTopics;
    }

    if (topics.length === 0) {
      topics = [{ tema: "Informações e dúvidas gerais", contagem: rows.length }];
    }

    topics.sort((a, b) => b.contagem - a.contagem);
    topics = topics.slice(0, 12);

    for (const topic of topics) {
      await supabase.from("chatbot_temas").upsert(
        {
          chatbot_id: chatbotId,
          tema: topic.tema,
          contagem: Math.max(1, Number(topic.contagem) || 1),
          ultima_ocorrencia: new Date().toISOString(),
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: "chatbot_id,tema" },
      );
    }

    const { data: savedTopics, error: savedError } = await supabase
      .from("chatbot_temas")
      .select("*")
      .eq("chatbot_id", chatbotId)
      .order("contagem", { ascending: false })
      .limit(15);

    if (savedError) throw new Error(savedError.message);

    const cleaned = (savedTopics || [])
      .map((topic) => ({
        ...topic,
        tema: String(topic.tema || "").replace(/\s+/g, " ").trim(),
      }))
      .filter((topic) => !isInvalidTema(topic.tema));

    return res.json({
      topics: cleaned,
      totalConversations: rows.length,
      lastUpdated: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[extract-topics]", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Erro desconhecido",
    });
  }
}
