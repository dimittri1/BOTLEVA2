import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.56.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Body = {
  chatbotId?: string;
  // Optional range
  startDate?: string;
  endDate?: string;
  // Modes
  filterType?: "session" | "period";
  // For session summaries
  sessionId?: string;
  // Fallback when sessao_id is NULL (we use single-<logId> on frontend)
  logId?: string;
};

function isUUID(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as Body;
    const chatbotId = body.chatbotId;
    const filterType = body.filterType ?? "period";

    if (!chatbotId) {
      return new Response(JSON.stringify({ error: "Parâmetro obrigatório ausente: chatbotId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Normalize session params
    let sessionId = body.sessionId?.trim();
    let logId = body.logId?.trim();

    // If frontend sent our synthetic key (single-<uuid>), convert to logId
    if (sessionId && sessionId.startsWith("single-") && !logId) {
      const maybe = sessionId.replace(/^single-/, "");
      if (isUUID(maybe)) logId = maybe;
      sessionId = undefined;
    }

    // Validation
    if (filterType === "session") {
      if (!sessionId && !logId) {
        return new Response(
          JSON.stringify({ error: "Parâmetros obrigatórios ausentes: sessionId ou logId" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      const { startDate, endDate } = body;
      if (!startDate || !endDate) {
        return new Response(
          JSON.stringify({ error: "Parâmetros obrigatórios ausentes: startDate e endDate" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch chatbot name
    const { data: chatbotData } = await supabase
      .from("chatbots")
      .select("nome")
      .eq("id", chatbotId)
      .single();
    const chatbotName = chatbotData?.nome || "Chatbot";


    // Build query
    let query = supabase
      .from("logs_chatbot")
      .select("*")
      .eq("chatbot_id", chatbotId)
      .order("criado_em", { ascending: true });

    // Range filtering is optional for session summaries, mandatory for period summaries
    if (body.startDate) query = query.gte("criado_em", body.startDate);
    if (body.endDate) query = query.lte("criado_em", body.endDate);

    if (filterType === "session") {
      if (logId) {
        query = query.eq("id", logId);
      } else if (sessionId) {
        query = query.eq("sessao_id", sessionId);
      }
    }

    const { data: logs, error } = await query;

    if (error) {
      console.error("summarize-logs: Error fetching logs:", error);
      throw error;
    }

    if (!logs || logs.length === 0) {
      return new Response(
        JSON.stringify({
          summary: filterType === "session"
            ? "Nenhuma mensagem encontrada nesta conversa."
            : "Nenhuma conversa encontrada para o período selecionado.",
          reason: "no_logs",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const computedStart = logs[0]?.criado_em;
    const computedEnd = logs[logs.length - 1]?.criado_em;

    // Group conversations by session and organize data
    const conversations = logs.reduce((acc: Record<string, any[]>, log: any) => {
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

    // Prepare context for AI analysis
    const periodLabel = computedStart && computedEnd
      ? `${new Date(computedStart).toLocaleDateString("pt-BR")} até ${new Date(computedEnd).toLocaleDateString("pt-BR")}`
      : "(período não informado)";

    let contextText = `Análise de Conversas do Chatbot\n`;
    contextText += `Período: ${periodLabel}\n`;
    contextText += `Total de interações: ${logs.length}\n\n`;

    const totalSessions = Object.keys(conversations).length;
    const domains = [...new Set(logs.map((log: any) => log.dominio).filter(Boolean))];
    const modes = [...new Set(logs.map((log: any) => log.modo).filter(Boolean))];

    contextText += `Sessões únicas: ${totalSessions}\n`;
    contextText += `Domínios: ${domains.join(", ") || "app-interno"}\n`;
    contextText += `Modos utilizados: ${modes.join(", ") || "conversa"}\n\n`;

    contextText += `Conversas:\n`;
    Object.keys(conversations)
      .slice(0, 5)
      .forEach((sessionKey, index) => {
        const conv = conversations[sessionKey];
        contextText += `\n--- Sessão ${index + 1} (${sessionKey}) ---\n`;
        conv.forEach((msg: any, msgIndex: number) => {
          if (msgIndex < 10) {
            contextText += `Usuário: ${msg.mensagem}\n`;
            if (msg.resposta) {
              contextText += `Chatbot: ${String(msg.resposta).substring(0, 600)}${String(msg.resposta).length > 600 ? "..." : ""}\n`;
            }
          }
        });
      });

    // Call Claude API for summary
    const claudeApiKey = Deno.env.get("CLAUDE_API_KEY");
    if (!claudeApiKey) {
      throw new Error("Claude API key não configurada");
    }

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
- NÃO avalie qualidade, pontos fortes ou pontos fracos
- NÃO inclua informações técnicas como domínios, URLs ou IPs
- Apenas descreva o que foi conversado e perguntado pelos usuários
- Use linguagem profissional, clara e direta
- Formate o texto de forma limpa sem usar markdown (evite #, *, -, etc.)
- Separe as seções com quebras de linha claras
- Mencione o nome "${chatbotName}" quando relevante`;

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": claudeApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-5",
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!claudeResponse.ok) {
      const errorText = await claudeResponse.text();
      console.error("summarize-logs: Claude API error:", claudeResponse.status, errorText);
      throw new Error(`Erro ao gerar resumo com IA (${claudeResponse.status}): ${errorText}`);
    }

    const claudeData = await claudeResponse.json();
    const summary = claudeData?.content?.[0]?.text;

    if (!summary) {
      throw new Error("IA não retornou resumo");
    }

    return new Response(
      JSON.stringify({
        summary,
        statistics: {
          totalInteractions: logs.length,
          totalSessions,
          domains,
          modes,
          period: { startDate: computedStart, endDate: computedEnd },
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in summarize-logs function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro interno do servidor" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
