import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  chatbotId: string;
  mes?: number;
  ano?: number;
  forceRegenerate?: boolean;
}

type LogRow = {
  id: string;
  mensagem: string | null;
  resposta: string | null;
  criado_em: string;
  sessao_id: string | null;
  bb_consumido: number | null;
};

const TECH_BANNED = /\b(fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https)\b/i;

const sanitizeText = (input: string) =>
  (input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const isErrorResponse = (resposta?: string | null) => {
  const r = (resposta || "").toLowerCase();
  return r.startsWith("[erro") || r.includes("n8n endpoint error") || r.includes("error status");
};

const stripTechnicalParagraphs = (text: string) => {
  const banned = /(n8n|endpoint|fallback|supabase|claude|gpt|http|https)/i;
  const parts = (text || "")
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !banned.test(p));
  return parts.join("\n\n").trim();
};

const isInvalidTema = (tema: string) => {
  const t = (tema || "").replace(/\s+/g, " ").trim();
  const lower = t.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);
  if (!lower || words.length < 2) return true;

  // Disallow technical and error-like themes
  if (TECH_BANNED.test(lower)) return true;
  if (/\berro\b/i.test(lower)) return true;

  const invalid = [
    /^<[^>]+>$/,
    /<[^>]+>/,
    /^style$/i,
    /^www\./i,
    /^\d+$/,
  ];

  return invalid.some((p) => p.test(lower));
};

const buildFallbackThemes = (logs: LogRow[]) => {
  const patterns: Array<{ pattern: RegExp; theme: string }> = [
    { pattern: /serviç|soluç|produto|plano|pacote/i, theme: "Informações sobre serviços" },
    { pattern: /orçament|cotação|proposta/i, theme: "Solicitar um orçamento" },
    { pattern: /email|e-mail|contacto|contato|telefone|whatsapp/i, theme: "Solicitação de contacto" },
    { pattern: /empresa|quem são|sobre vocês|drakoyuda/i, theme: "Saber mais sobre a empresa" },
    { pattern: /pag|preç|valor|cobr|fatura|kz|cartão|transfer/i, theme: "Dúvidas sobre pagamentos" },
    { pattern: /agend|marca|reserv|horár|consulta/i, theme: "Agendamento de consultas" },
    { pattern: /ajud|suport|dúvida|duvida|como faço/i, theme: "Esclarecer dúvidas e orientações" },
  ];

  const counts: Record<string, number> = {};
  for (const l of logs) {
    const user = sanitizeText(l.mensagem || "");
    const bot = isErrorResponse(l.resposta) ? "" : sanitizeText(l.resposta || "");
    const text = `${user} ${bot}`.trim();
    if (!text) continue;

    for (const { pattern, theme } of patterns) {
      if (pattern.test(text)) counts[theme] = (counts[theme] || 0) + 1;
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([tema]) => tema)
    .filter((t) => !isInvalidTema(t))
    .slice(0, 8);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: RequestBody = await req.json();
    const { chatbotId, forceRegenerate = false } = body;

    const now = new Date();
    const defaultTarget = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const mes = body.mes || defaultTarget.getMonth() + 1;
    const ano = body.ano || defaultTarget.getFullYear();

    if (!chatbotId) {
      return new Response(JSON.stringify({ error: "chatbotId é obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("[generate-monthly-summary] start", {
      chatbotId,
      mes,
      ano,
      forceRegenerate,
      hasLovableKey: Boolean(lovableApiKey),
    });

     if (!forceRegenerate) {
       // With history enabled, there may be multiple summaries for the same month.
       // We treat the most recent one as the “existing summary”.
       const { data: existing, error: existingError } = await supabase
         .from("chatbot_resumos_mensais")
         .select("*")
         .eq("chatbot_id", chatbotId)
         .eq("mes", mes)
         .eq("ano", ano)
         .order("criado_em", { ascending: false })
         .limit(1)
         .maybeSingle();

       if (existingError) {
         console.error("[generate-monthly-summary] existing check error", existingError);
       }

       if (existing) {
         return new Response(
           JSON.stringify({ summary: existing, message: "Resumo já existente", isExisting: true }),
           { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
         );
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

    if (logsError) {
      console.error("[generate-monthly-summary] fetch logs error", logsError);
      throw logsError;
    }

    const rows = (logs || []) as LogRow[];

    if (rows.length === 0) {
      return new Response(
        JSON.stringify({ summary: null, message: "Não há conversas neste mês para resumir" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const uniqueSessions = new Set(rows.map((l) => l.sessao_id).filter(Boolean));
    const totalConversas = uniqueSessions.size || 0;
    const totalMensagens = rows.length;
    const totalBBs = rows.reduce((sum, l) => sum + (Number(l.bb_consumido) || 0), 0);

    const { data: chatbot, error: botErr } = await supabase
      .from("chatbots")
      .select("nome")
      .eq("id", chatbotId)
      .maybeSingle();

    if (botErr) {
      console.error("[generate-monthly-summary] fetch chatbot error", botErr);
    }

    const chatbotName = chatbot?.nome || "Chatbot";

    const mesesPt = [
      "Janeiro",
      "Fevereiro",
      "Março",
      "Abril",
      "Maio",
      "Junho",
      "Julho",
      "Agosto",
      "Setembro",
      "Outubro",
      "Novembro",
      "Dezembro",
    ];

    // Remove technical error responses from sample (keep them in stats)
    const safeRows = rows.map((r) => ({
      ...r,
      resposta: isErrorResponse(r.resposta) ? null : r.resposta,
    }));

    const sampleRows = safeRows.length > 240 ? [...safeRows.slice(0, 120), ...safeRows.slice(-120)] : safeRows;

    const conversationSample = sampleRows
      .map((l) => {
        const u = sanitizeText(l.mensagem || "").slice(0, 180);
        const b = sanitizeText(l.resposta || "").slice(0, 180);
        return `Usuário: ${u}\nBot: ${b}`;
      })
      .join("\n---\n");

    let resumoText = "";
    let temasExtraidos: string[] = [];

    if (lovableApiKey) {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${lovableApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content: `Você cria RESUMOS MENSAIS COMPLETOS e CONFIÁVEIS para chatbots.

REQUISITOS (NÃO NEGOCIÁVEL):
- Baseie-se EXCLUSIVAMENTE nos dados fornecidos
- Inclua OBRIGATORIAMENTE: nome do chatbot, total de conversas, total de mensagens, BBs consumidos
- Inclua as seções: VISÃO GERAL, ESTATÍSTICAS, TEMAS MAIS FALADOS, DESEMPENHO GERAL, DESTAQUES, BENEFÍCIOS
- Extraia 5 a 8 TEMAS REAIS (2 a 6 palavras cada), SEM termos técnicos

PROIBIDO:
- Mencionar erros técnicos, endpoints, integrações, fallbacks ou nomes de infra/modelos
- Qualquer termo técnico (ex: <ul>, style, endpoint, api, http, Supabase, Claude, GPT)
- Temas de 1 palavra

FORMATO:
- Texto em português, claro, executivo (máx. 550 palavras)
- No final, em linha única: TEMAS: tema1, tema2, ... (até 8)`,
            },
            {
              role: "user",
              content: `Crie o resumo mensal com base nos dados.

CHATBOT: ${chatbotName}
PERÍODO: ${mesesPt[mes - 1]} de ${ano}

ESTATÍSTICAS:
- Total de conversas: ${totalConversas}
- Total de mensagens: ${totalMensagens}
- BBs consumidos: ${totalBBs.toFixed(2)}

AMOSTRA DE CONVERSAS (sem erros técnicos):
${conversationSample}`,
            },
          ],
          temperature: 0.3,
          max_tokens: 1200,
        }),
      });

      if (!response.ok) {
        const t = await response.text();
        console.error("[generate-monthly-summary] ai error", response.status, t);
      } else {
        const data = await response.json();
        resumoText = (data.choices?.[0]?.message?.content || "").trim();

        const temasMatch = resumoText.match(/TEMAS:\s*(.+)$/im);
        if (temasMatch) {
          temasExtraidos = temasMatch[1]
            .split(",")
            .map((t) => t.trim())
            .filter((t) => t.length > 3 && t.length < 80)
            .filter((t) => !isInvalidTema(t));
          resumoText = resumoText.replace(/TEMAS:\s*.+$/im, "").trim();
        }

        resumoText = stripTechnicalParagraphs(resumoText);
      }
    }

    // Fallback topics for completeness
    const fallbackThemes = buildFallbackThemes(rows);
    if (temasExtraidos.length < 3) {
      temasExtraidos = fallbackThemes.length ? fallbackThemes : ["Informações e dúvidas gerais"];
    }

    if (!resumoText) {
      resumoText = [
        `VISÃO GERAL` ,
        `Resumo mensal do chatbot ${chatbotName} em ${mesesPt[mes - 1]} de ${ano}.`,
        ``,
        `ESTATÍSTICAS`,
        `• Total de conversas: ${totalConversas}`,
        `• Total de mensagens: ${totalMensagens}`,
        `• BBs consumidos: ${totalBBs.toFixed(2)}`,
        ``,
        `TEMAS MAIS FALADOS`,
        ...temasExtraidos.slice(0, 8).map((t) => `• ${t}`),
        ``,
        `DESEMPENHO GERAL`,
        `O atendimento foi baseado nas interações registradas no período, mantendo foco em esclarecimento e orientação ao usuário.`,
        ``,
        `DESTAQUES`,
        `• Perguntas recorrentes foram atendidas com respostas informativas.` ,
        ``,
        `BENEFÍCIOS`,
        `• Ajuda a organizar e acelerar o atendimento inicial ao usuário, reduzindo esforço manual.` ,
      ].join("\n");
    }

    // Guarantee summary includes the chatbot name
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
       console.error("[generate-monthly-summary] save error", saveError);
       throw new Error(
         saveError?.message || "Falha ao salvar o resumo mensal (nenhuma linha retornada)",
       );
     }

    console.log("[generate-monthly-summary] done", { chatbotId, mes, ano, temas: temasExtraidos.length });

    return new Response(
      JSON.stringify({ summary: savedSummary, message: "Resumo gerado com sucesso", isExisting: false }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("[generate-monthly-summary] fatal", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
