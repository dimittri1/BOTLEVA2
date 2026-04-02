import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  chatbotId: string;
  forceRefresh?: boolean;
}

type LogRow = {
  mensagem: string | null;
  resposta: string | null;
  criado_em: string;
  sessao_id: string | null;
};

const TECH_BANNED = /\b(erro|fallback|endpoint|n8n|claude|gpt|lovable|supabase|api|http|https|exception)\b/i;
const META_BANNED = /\b(mensagem inicial|saudaç)\b/i;

const sanitizeText = (input: string) => {
  const t = (input || "")
    // remove HTML
    .replace(/<[^>]*>/g, " ")
    // remove code blocks
    .replace(/```[\s\S]*?```/g, " ")
    // remove known technical noise tokens
    .replace(TECH_BANNED, " ")
    // remove n8n-style error prefixes
    .replace(/\[ERRO[^\]]*\][^\n]*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t;
};

const isErrorResponse = (resposta?: string | null) => {
  const r = (resposta || "").toLowerCase();
  return r.startsWith("[erro") || r.includes("n8n endpoint error") || r.includes("error status");
};

const isInvalidTema = (tema: string) => {
  const t = (tema || "").replace(/\s+/g, " ").trim();
  const lower = t.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean);
  if (!lower || words.length < 2) return true;

  if (TECH_BANNED.test(lower)) return true;
  if (META_BANNED.test(lower)) return true;

  const invalidPatterns: RegExp[] = [
    /^<[^>]+>$/,
    /<[^>]+>/,
    /^#[a-f0-9]{3,6};?$/i,
    /^style$/i,
    /^font[-_]/i,
    /^color$/i,
    /^www\./i,
    /^\d+$/,
  ];

  return invalidPatterns.some((p) => p.test(lower));
};

const buildFallbackTopics = (logs: LogRow[]) => {
  const themePatterns: Record<string, number> = {};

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

  const topics = Object.entries(themePatterns)
    .sort((a, b) => b[1] - a[1])
    .map(([tema, contagem]) => ({ tema, contagem }))
    .filter((t) => !isInvalidTema(t.tema))
    .slice(0, 10);

  return topics;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { chatbotId, forceRefresh = false }: RequestBody = await req.json();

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

    console.log("[extract-topics] start", {
      chatbotId,
      forceRefresh,
      hasLovableKey: Boolean(lovableApiKey),
    });

    if (forceRefresh) {
      const { error: delError } = await supabase.from("chatbot_temas").delete().eq("chatbot_id", chatbotId);
      if (delError) {
        console.error("[extract-topics] delete old topics error", delError);
        throw delError;
      }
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

    if (logsError) {
      console.error("[extract-topics] fetch logs error", logsError);
      throw logsError;
    }

    const rows = (logs || []) as LogRow[];

    if (rows.length === 0) {
      return new Response(
        JSON.stringify({ topics: [], message: "Não há conversas suficientes para extrair temas" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let topics: { tema: string; contagem: number }[] = [];

    if (lovableApiKey) {
      const conversationSample = rows
        .slice(0, 160)
        .map((l) => {
          const u = sanitizeText(l.mensagem || "").slice(0, 220);
          const b = isErrorResponse(l.resposta) ? "" : sanitizeText(l.resposta || "").slice(0, 220);
          return `Usuário: ${u}\nBot: ${b}`;
        })
        .join("\n---\n");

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
              content: `Você extrai TEMAS REAIS (intenções/assuntos) de conversas.

REGRAS CRÍTICAS:
- Retorne APENAS JSON válido (sem markdown)
- Gere de 8 a 12 temas
- Cada tema DEVE ter 2 a 6 palavras (frases completas), em português
- Temas devem ser intenções/assuntos do usuário (ex: "Dúvidas sobre pagamentos")

PROIBIDO (NUNCA INCLUA):
- HTML/CSS/termos técnicos: <ul>, style, endpoint, api, http, fallback
- Qualquer tema que descreva erro/falha/instabilidade (ex: "Erro técnico", "Falha de sistema")
- Nomes de modelos/infra: Claude, GPT, Lovable, Supabase
- Uma única palavra
- Tópicos meta como "mensagem inicial" / "saudação"

Formato: {"topics":[{"tema":"...","contagem":12}, ...]}\nOrdene por contagem desc.`,
            },
            {
              role: "user",
              content: `Extraia temas significativos destas conversas (use apenas temas úteis e não técnicos):\n\n${conversationSample}`,
            },
          ],
          temperature: 0.2,
          max_tokens: 700,
        }),
      });

      if (!response.ok) {
        const t = await response.text();
        console.error("[extract-topics] ai error", response.status, t);
      } else {
        const data = await response.json();
        let content = data.choices?.[0]?.message?.content || "";
        content = content.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();

        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            topics = (parsed.topics || [])
              .map((t: any) => ({
                tema: String(t.tema || "").replace(/\s+/g, " ").trim(),
                contagem: Math.max(1, Number(t.contagem) || 1),
              }))
              .filter((t: any) => !isInvalidTema(t.tema));
          }
        } catch (e) {
          console.error("[extract-topics] parse error", e);
        }
      }
    }

    // Ensure minimum useful topics by merging deterministic intent topics
    const fallbackTopics = buildFallbackTopics(rows);
    if (topics.length === 0) {
      topics = fallbackTopics;
    } else if (topics.length < 5 && fallbackTopics.length > 0) {
      const map = new Map<string, { tema: string; contagem: number }>();
      for (const t of topics) map.set(t.tema.toLowerCase(), t);
      for (const ft of fallbackTopics) {
        const k = ft.tema.toLowerCase();
        if (!map.has(k)) map.set(k, ft);
      }
      topics = Array.from(map.values()).filter((t) => !isInvalidTema(t.tema));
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

    if (savedError) {
      console.error("[extract-topics] fetch saved topics error", savedError);
    }

    const cleaned = (savedTopics || [])
      .map((t: any) => ({ ...t, tema: String(t.tema || "").replace(/\s+/g, " ").trim() }))
      .filter((t: any) => !isInvalidTema(t.tema));

    console.log("[extract-topics] done", { chatbotId, topics: cleaned.length });

    return new Response(
      JSON.stringify({
        topics: cleaned,
        totalConversations: rows.length,
        lastUpdated: new Date().toISOString(),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("[extract-topics] fatal", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
