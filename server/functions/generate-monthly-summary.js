import { generateAiText } from "../lib/ai.js";
import { createInternalClient } from "../lib/internal-client.js";

const TECH_BANNED = /\b(fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https)\b/i;

function sanitizeText(input) {
  return String(input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isErrorResponse(response) {
  const normalized = String(response || "").toLowerCase();
  return normalized.startsWith("[erro") || normalized.includes("n8n endpoint error") || normalized.includes("error status");
}

function stripTechnicalParagraphs(text) {
  const banned = /(n8n|endpoint|fallback|supabase|claude|gpt|http|https)/i;
  return String(text || "")
    .split(/\n\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .filter((paragraph) => !banned.test(paragraph))
    .join("\n\n")
    .trim();
}

function isInvalidTema(topic) {
  const normalized = String(topic || "").replace(/\s+/g, " ").trim().toLowerCase();
  const words = normalized.split(/\s+/).filter(Boolean);
  if (!normalized || words.length < 2) return true;
  if (TECH_BANNED.test(normalized) || /\berro\b/i.test(normalized)) return true;
  return [/^<[^>]+>$/, /<[^>]+>/, /^style$/i, /^www\./i, /^\d+$/].some((pattern) =>
    pattern.test(normalized),
  );
}

function cleanThemeLabel(topic) {
  return String(topic || "")
    .replace(/[*_`#]+/g, " ")
    .replace(/^[\s\-•:;,.]+/, "")
    .replace(/\s+/g, " ")
    .replace(/[.;:,!?]+$/g, "")
    .trim();
}

function buildFallbackThemes(logs) {
  const patterns = [
    { pattern: /serviç|soluç|produto|plano|pacote/i, theme: "Informações sobre serviços" },
    { pattern: /orçament|cotação|proposta/i, theme: "Solicitar um orçamento" },
    { pattern: /email|e-mail|contacto|contato|telefone|whatsapp/i, theme: "Solicitação de contacto" },
    { pattern: /empresa|quem são|sobre vocês|drakoyuda/i, theme: "Saber mais sobre a empresa" },
    { pattern: /pag|preç|valor|cobr|fatura|kz|cartão|transfer/i, theme: "Dúvidas sobre pagamentos" },
    { pattern: /agend|marca|reserv|horár|consulta/i, theme: "Agendamento de consultas" },
    { pattern: /ajud|suport|dúvida|duvida|como faço/i, theme: "Esclarecer dúvidas e orientações" },
  ];

  const counts = {};
  for (const log of logs) {
    const userText = sanitizeText(log.mensagem || "");
    const botText = isErrorResponse(log.resposta) ? "" : sanitizeText(log.resposta || "");
    const text = `${userText} ${botText}`.trim();
    if (!text) continue;

    for (const { pattern, theme } of patterns) {
      if (pattern.test(text)) {
        counts[theme] = (counts[theme] || 0) + 1;
      }
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([tema]) => tema)
    .filter((tema) => !isInvalidTema(tema))
    .slice(0, 8);
}

export async function generateMonthlySummary(req, res) {
  try {
    const body = req.body || {};
    const { chatbotId, forceRegenerate = false } = body;
    const now = new Date();
    const defaultTarget = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const mes = body.mes || defaultTarget.getMonth() + 1;
    const ano = body.ano || defaultTarget.getFullYear();

    if (!chatbotId) {
      return res.status(400).json({ error: "chatbotId é obrigatório" });
    }

    const supabase = createInternalClient();

    if (!forceRegenerate) {
      const { data: existing } = await supabase
        .from("chatbot_resumos_mensais")
        .select("*")
        .eq("chatbot_id", chatbotId)
        .eq("mes", mes)
        .eq("ano", ano)
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existing) {
        return res.json({
          summary: existing,
          message: "Resumo já existente",
          isExisting: true,
        });
      }
    }

    const startDate = new Date(ano, mes - 1, 1);
    const endDate = new Date(ano, mes, 0, 23, 59, 59, 999);

    const { data: logs, error: logsError } = await supabase
      .from("logs_chatbot")
      .select("id, mensagem, resposta, criado_em, sessao_id, bb_consumido")
      .eq("chatbot_id", chatbotId)
      .gte("criado_em", startDate.toISOString())
      .lte("criado_em", endDate.toISOString())
      .order("criado_em", { ascending: true });

    if (logsError) throw new Error(logsError.message);

    const rows = logs || [];
    if (rows.length === 0) {
      return res.json({
        summary: null,
        message: "Não há conversas neste mês para resumir",
      });
    }

    const uniqueSessions = new Set(rows.map((row) => row.sessao_id).filter(Boolean));
    const totalConversas = uniqueSessions.size || 0;
    const totalMensagens = rows.length;
    const totalBBs = rows.reduce((sum, row) => sum + (Number(row.bb_consumido) || 0), 0);

    const { data: chatbot } = await supabase
      .from("chatbots")
      .select("nome")
      .eq("id", chatbotId)
      .maybeSingle();

    const chatbotName = chatbot?.nome || "Chatbot";
    const mesesPt = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

    const safeRows = rows.map((row) => ({
      ...row,
      resposta: isErrorResponse(row.resposta) ? null : row.resposta,
    }));

    const sampleRows = safeRows.length > 240 ? [...safeRows.slice(0, 120), ...safeRows.slice(-120)] : safeRows;

    const conversationSample = sampleRows
      .map((row) => {
        const userText = sanitizeText(row.mensagem || "").slice(0, 180);
        const botText = sanitizeText(row.resposta || "").slice(0, 180);
        return `Usuário: ${userText}\nBot: ${botText}`;
      })
      .join("\n---\n");

    let resumoText = "";
    let temasExtraidos = [];

    try {
      const aiResult = await generateAiText({
        systemInstruction: `Você cria RESUMOS MENSAIS COMPLETOS e CONFIÁVEIS para chatbots.
Inclua nome do chatbot, total de conversas, total de mensagens, BBs consumidos e uma linha final "TEMAS: ..."`,
        prompt: `CHATBOT: ${chatbotName}
PERÍODO: ${mesesPt[mes - 1]} de ${ano}
Total de conversas: ${totalConversas}
Total de mensagens: ${totalMensagens}
BBs consumidos: ${totalBBs.toFixed(2)}

AMOSTRA DE CONVERSAS:
${conversationSample}`,
        temperature: 0.3,
        maxTokens: 1200,
      });

      resumoText = String(aiResult.text || "").trim();
      const temasMatch = resumoText.match(/TEMAS:\s*(.+)$/im);
      if (temasMatch) {
        temasExtraidos = temasMatch[1]
          .split(",")
          .map((tema) => cleanThemeLabel(tema))
          .filter((tema) => tema.length > 3 && tema.length < 80)
          .filter((tema) => !isInvalidTema(tema));
        resumoText = resumoText.replace(/TEMAS:\s*.+$/im, "").trim();
      }
      resumoText = stripTechnicalParagraphs(resumoText);
    } catch (error) {
      console.error("[generate-monthly-summary] ai error", error);
    }

    const fallbackThemes = buildFallbackThemes(rows);
    if (temasExtraidos.length < 3) {
      temasExtraidos = fallbackThemes.length ? fallbackThemes : ["Informações e dúvidas gerais"];
    }

    temasExtraidos = temasExtraidos
      .map((tema) => cleanThemeLabel(tema))
      .filter((tema) => tema.length > 3 && tema.length < 80)
      .filter((tema) => !isInvalidTema(tema))
      .slice(0, 8);

    if (!resumoText) {
      resumoText = [
        "VISÃO GERAL",
        `Resumo mensal do chatbot ${chatbotName} em ${mesesPt[mes - 1]} de ${ano}.`,
        "",
        "ESTATÍSTICAS",
        `• Total de conversas: ${totalConversas}`,
        `• Total de mensagens: ${totalMensagens}`,
        `• BBs consumidos: ${totalBBs.toFixed(2)}`,
        "",
        "TEMAS MAIS FALADOS",
        ...temasExtraidos.slice(0, 8).map((tema) => `• ${tema}`),
      ].join("\n");
    }

    if (!resumoText.toLowerCase().includes(chatbotName.toLowerCase())) {
      resumoText = `Chatbot: ${chatbotName}\n\n${resumoText}`;
    }

    const { data: savedSummary, error: saveError } = await supabase
      .from("chatbot_resumos_mensais")
      .insert({
        chatbot_id: chatbotId,
        mes,
        ano,
        resumo: resumoText,
        total_conversas: totalConversas,
        total_mensagens: totalMensagens,
        total_bbs_consumidos: totalBBs,
        temas_principais: temasExtraidos,
        criado_em: new Date().toISOString(),
      })
      .select("*")
      .maybeSingle();

    if (saveError || !savedSummary) {
      throw new Error(saveError?.message || "Falha ao salvar o resumo mensal");
    }

    return res.json({
      summary: savedSummary,
      message: "Resumo gerado com sucesso",
      isExisting: false,
    });
  } catch (error) {
    console.error("[generate-monthly-summary]", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Erro desconhecido",
    });
  }
}
