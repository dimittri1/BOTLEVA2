import { generateAiText } from "../lib/ai.js";
import { createInternalClient } from "../lib/internal-client.js";

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function summarizeLogs(req, res) {
  try {
    const body = req.body || {};
    const chatbotId = body.chatbotId;
    const filterType = body.filterType ?? "period";

    if (!chatbotId) {
      return res.status(400).json({ error: "Parâmetro obrigatório ausente: chatbotId" });
    }

    let sessionId = body.sessionId?.trim();
    let logId = body.logId?.trim();

    if (sessionId && sessionId.startsWith("single-") && !logId) {
      const maybe = sessionId.replace(/^single-/, "");
      if (isUuid(maybe)) logId = maybe;
      sessionId = undefined;
    }

    if (filterType === "session") {
      if (!sessionId && !logId) {
        return res
          .status(400)
          .json({ error: "Parâmetros obrigatórios ausentes: sessionId ou logId" });
      }
    } else if (!body.startDate || !body.endDate) {
      return res
        .status(400)
        .json({ error: "Parâmetros obrigatórios ausentes: startDate e endDate" });
    }

    const supabase = createInternalClient();
    const { data: chatbotData } = await supabase
      .from("chatbots")
      .select("nome")
      .eq("id", chatbotId)
      .single();

    let query = supabase
      .from("logs_chatbot")
      .select("*")
      .eq("chatbot_id", chatbotId)
      .order("criado_em", { ascending: true });

    if (body.startDate) query = query.gte("criado_em", body.startDate);
    if (body.endDate) query = query.lte("criado_em", body.endDate);

    if (filterType === "session") {
      if (logId) query = query.eq("id", logId);
      if (!logId && sessionId) query = query.eq("sessao_id", sessionId);
    }

    const { data: logs, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    if (!logs || logs.length === 0) {
      return res.json({
        summary:
          filterType === "session"
            ? "Nenhuma mensagem encontrada nesta conversa."
            : "Nenhuma conversa encontrada para o período selecionado.",
        reason: "no_logs",
      });
    }

    const computedStart = logs[0]?.criado_em;
    const computedEnd = logs[logs.length - 1]?.criado_em;
    const chatbotName = chatbotData?.nome || "Chatbot";

    const conversations = logs.reduce((acc, log) => {
      const key = log.sessao_id ?? `log-${log.id}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push({
        mensagem: log.mensagem,
        resposta: log.resposta,
        timestamp: log.criado_em,
        modo: log.modo,
        origem: log.origem,
        dominio: log.dominio,
      });
      return acc;
    }, {});

    const periodLabel =
      computedStart && computedEnd
        ? `${new Date(computedStart).toLocaleDateString("pt-BR")} até ${new Date(computedEnd).toLocaleDateString("pt-BR")}`
        : "(período não informado)";

    const totalSessions = Object.keys(conversations).length;
    const domains = [...new Set(logs.map((log) => log.dominio).filter(Boolean))];
    const modes = [...new Set(logs.map((log) => log.modo).filter(Boolean))];

    let contextText = `Análise de Conversas do Chatbot\n`;
    contextText += `Período: ${periodLabel}\n`;
    contextText += `Total de interações: ${logs.length}\n\n`;
    contextText += `Sessões únicas: ${totalSessions}\n`;
    contextText += `Domínios: ${domains.join(", ") || "app-interno"}\n`;
    contextText += `Modos utilizados: ${modes.join(", ") || "conversa"}\n\n`;
    contextText += `Conversas:\n`;

    Object.keys(conversations)
      .slice(0, 5)
      .forEach((sessionKey, index) => {
        const conversation = conversations[sessionKey];
        contextText += `\n--- Sessão ${index + 1} (${sessionKey}) ---\n`;
        conversation.forEach((message, messageIndex) => {
          if (messageIndex < 10) {
            contextText += `Usuário: ${message.mensagem}\n`;
            if (message.resposta) {
              const responseText = String(message.resposta);
              contextText += `Chatbot: ${responseText.slice(0, 600)}${responseText.length > 600 ? "..." : ""}\n`;
            }
          }
        });
      });

    const prompt = `Você é um especialista em criar resumos objetivos de conversas. Analise os dados do chatbot "${chatbotName}" e crie um resumo APENAS do conteúdo das conversas em português.

Dados para análise:
${contextText}

Crie um resumo focado APENAS no que foi conversado:

RESUMO DE CONVERSAS - ${chatbotName.toUpperCase()}
Descreva de forma clara e objetiva o que foi discutido nas conversas.

PRINCIPAIS TÓPICOS ABORDADOS
Liste os assuntos e temas mais frequentes que os usuários perguntaram ou discutiram.

PERGUNTAS FREQUENTES
Resuma as dúvidas e perguntas mais comuns que os usuários fizeram.

INFORMAÇÕES SOLICITADAS
Descreva o tipo de informações e respostas que os usuários buscavam.

REGRAS OBRIGATÓRIAS:
- Foque APENAS em resumir o conteúdo das conversas
- NÃO faça avaliações sobre o chatbot, a IA ou suas respostas
- NÃO sugira melhorias ou recomendações
- NÃO mencione equipe técnica, desenvolvedores ou performance
- NÃO inclua informações técnicas como domínios, URLs ou IPs`;

    const aiResult = await generateAiText({
      prompt,
      temperature: 0.2,
      maxTokens: 2000,
    });
    const summary = aiResult.text;

    if (!summary) {
      throw new Error("IA não retornou resumo");
    }

    return res.json({
      summary,
      source: aiResult.provider,
      model: aiResult.model,
      fallback_from: aiResult.fallbackFrom || null,
      statistics: {
        totalInteractions: logs.length,
        totalSessions,
        domains,
        modes,
        period: { startDate: computedStart, endDate: computedEnd },
      },
    });
  } catch (error) {
    console.error("[summarize-logs]", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Erro interno do servidor",
    });
  }
}
