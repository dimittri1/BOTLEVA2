import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface RequestBody {
  chatbotId: string;
  topic: string;
  maxSessions?: number;
}

type LogRow = {
  id: string;
  mensagem: string;
  resposta: string | null;
  criado_em: string;
  sessao_id: string | null;
};

const sanitizeText = (input: string) =>
  (input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim();

function safeJsonExtract(text: string): any | null {
  const cleaned = (text || "").replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { chatbotId, topic, maxSessions = 20 }: RequestBody = await req.json();

    if (!chatbotId || !topic) {
      return new Response(JSON.stringify({ error: "chatbotId e topic são obrigatórios" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // last 31 days (aligned with retention hint)
    const since = new Date();
    since.setDate(since.getDate() - 31);

    const { data: logs, error: logsError } = await supabase
      .from("logs_chatbot")
      .select("id, mensagem, resposta, criado_em, sessao_id")
      .eq("chatbot_id", chatbotId)
      .gte("criado_em", since.toISOString())
      .order("criado_em", { ascending: true })
      .limit(1200);

    if (logsError) throw logsError;

    const rows = (logs || []) as LogRow[];
    if (rows.length === 0) {
      return new Response(JSON.stringify({ messages: [], sessions: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // group by session
    const bySession = new Map<string, LogRow[]>();
    for (const r of rows) {
      const sid = r.sessao_id || `single-${r.id}`;
      const arr = bySession.get(sid) || [];
      arr.push(r);
      bySession.set(sid, arr);
    }

    const sessions = Array.from(bySession.entries()).map(([sid, msgs]) => {
      const first = msgs[0]?.criado_em;
      const last = msgs[msgs.length - 1]?.criado_em;
      const preview = msgs
        .slice(0, 6)
        .map((m) => {
          const u = sanitizeText(m.mensagem).slice(0, 140);
          const b = sanitizeText(m.resposta || "").slice(0, 140);
          return `U: ${u}\nB: ${b}`;
        })
        .join("\n");
      return { sid, first, last, preview, size: msgs.length };
    });

    // newest sessions first for selection context
    sessions.sort((a, b) => new Date(b.last || 0).getTime() - new Date(a.last || 0).getTime());

    const candidateSessions = sessions.slice(0, 60);

    let selectedSessionIds: string[] = [];

    if (lovableApiKey) {
      const payload = candidateSessions
        .map((s) => `SESSAO: ${s.sid}\n${s.preview}`)
        .join("\n\n---\n\n");

      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
              content: `Você deve selecionar conversas (IDs de sessão) que correspondem ao TEMA informado.

REGRAS:
- Retorne APENAS JSON válido
- Selecione até ${maxSessions} sessões no máximo
- Se houver dúvida, inclua sessões que claramente tratem do tema

Formato: {"sessionIds":["id1","id2",...]}`,
            },
            {
              role: "user",
              content: `TEMA: ${topic}\n\nCONVERSAS (prévia):\n${payload}`,
            },
          ],
          temperature: 0.1,
          max_tokens: 500,
        }),
      });

      if (resp.ok) {
        const data = await resp.json();
        const content = data.choices?.[0]?.message?.content || "";
        const parsed = safeJsonExtract(content);
        if (parsed?.sessionIds && Array.isArray(parsed.sessionIds)) {
          selectedSessionIds = parsed.sessionIds.map((s: any) => String(s));
        }
      }
    }

    // Deterministic fallback (never return empty when data exists): keyword pick by topic words
    if (selectedSessionIds.length === 0) {
      const stop = new Set(["de", "do", "da", "dos", "das", "em", "na", "no", "nas", "nos", "e", "ou", "para", "com", "sobre"]);
      const words = topic
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 2 && !stop.has(w));

      const matched: string[] = [];
      for (const s of candidateSessions) {
        const hay = (s.preview || "").toLowerCase();
        if (words.some((w) => hay.includes(w))) {
          matched.push(s.sid);
        }
        if (matched.length >= maxSessions) break;
      }

      selectedSessionIds = matched;
    }

    // absolute fallback: most recent sessions
    if (selectedSessionIds.length === 0) {
      selectedSessionIds = candidateSessions.slice(0, Math.min(maxSessions, 5)).map((s) => s.sid);
    }

    const selectedSet = new Set(selectedSessionIds);

    // Flatten messages from selected sessions in chronological order
    const selectedMessages: LogRow[] = [];
    for (const s of sessions) {
      if (!selectedSet.has(s.sid)) continue;
      const msgs = bySession.get(s.sid) || [];
      // msgs already ordered by criado_em asc because source rows are asc
      selectedMessages.push(...msgs.map((m) => ({ ...m, sessao_id: s.sid })));
    }

    // Ensure chronological
    selectedMessages.sort((a, b) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime());

    return new Response(
      JSON.stringify({
        topic,
        sessionIds: selectedSessionIds,
        messages: selectedMessages,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("[topic-conversations] error", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Erro desconhecido" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
