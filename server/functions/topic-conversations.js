import { generateAiText } from "../lib/ai.js";
import { createInternalClient } from "../lib/internal-client.js";

function sanitizeText(input) {
  return String(input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeJsonExtract(text) {
  const cleaned = String(text || "").replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export async function topicConversations(req, res) {
  try {
    const { chatbotId, topic, maxSessions = 20 } = req.body || {};

    if (!chatbotId || !topic) {
      return res.status(400).json({ error: "chatbotId e topic são obrigatórios" });
    }

    const supabase = createInternalClient();
    const since = new Date();
    since.setDate(since.getDate() - 31);

    const { data: logs, error } = await supabase
      .from("logs_chatbot")
      .select("id, mensagem, resposta, criado_em, sessao_id")
      .eq("chatbot_id", chatbotId)
      .gte("criado_em", since.toISOString())
      .order("criado_em", { ascending: true })
      .limit(1200);

    if (error) {
      throw new Error(error.message);
    }

    const rows = logs || [];
    if (rows.length === 0) {
      return res.json({ messages: [], sessions: [] });
    }

    const bySession = new Map();
    for (const row of rows) {
      const sessionId = row.sessao_id || `single-${row.id}`;
      const current = bySession.get(sessionId) || [];
      current.push(row);
      bySession.set(sessionId, current);
    }

    const sessions = Array.from(bySession.entries()).map(([sessionId, messages]) => {
      const first = messages[0]?.criado_em;
      const last = messages[messages.length - 1]?.criado_em;
      const preview = messages
        .slice(0, 6)
        .map((message) => {
          const userText = sanitizeText(message.mensagem).slice(0, 140);
          const botText = sanitizeText(message.resposta || "").slice(0, 140);
          return `U: ${userText}\nB: ${botText}`;
        })
        .join("\n");

      return {
        sid: sessionId,
        first,
        last,
        preview,
        size: messages.length,
      };
    });

    sessions.sort((a, b) => new Date(b.last || 0).getTime() - new Date(a.last || 0).getTime());
    const candidateSessions = sessions.slice(0, 60);

    let selectedSessionIds = [];

    try {
      const payload = candidateSessions
        .map((session) => `SESSAO: ${session.sid}\n${session.preview}`)
        .join("\n\n---\n\n");

      const aiResult = await generateAiText({
        systemInstruction: `Você deve selecionar conversas (IDs de sessão) que correspondem ao TEMA informado.

REGRAS:
- Retorne APENAS JSON válido
- Selecione até ${maxSessions} sessões no máximo
- Se houver dúvida, inclua sessões que claramente tratem do tema

Formato: {"sessionIds":["id1","id2",...]}`,
        prompt: `TEMA: ${topic}\n\nCONVERSAS (prévia):\n${payload}`,
        temperature: 0.1,
        maxTokens: 500,
        responseMimeType: "application/json",
      });

      const parsed = safeJsonExtract(aiResult.text);
      if (Array.isArray(parsed?.sessionIds)) {
        selectedSessionIds = parsed.sessionIds.map((item) => String(item));
      }
    } catch (error) {
      console.error("[topic-conversations] ai error", error);
    }

    if (selectedSessionIds.length === 0) {
      const stopWords = new Set(["de", "do", "da", "dos", "das", "em", "na", "no", "nas", "nos", "e", "ou", "para", "com", "sobre"]);
      const words = String(topic)
        .toLowerCase()
        .split(/\s+/)
        .map((word) => word.trim())
        .filter((word) => word.length > 2 && !stopWords.has(word));

      const matched = [];
      for (const session of candidateSessions) {
        const haystack = String(session.preview || "").toLowerCase();
        if (words.some((word) => haystack.includes(word))) {
          matched.push(session.sid);
        }
        if (matched.length >= maxSessions) break;
      }

      selectedSessionIds = matched;
    }

    if (selectedSessionIds.length === 0) {
      selectedSessionIds = candidateSessions
        .slice(0, Math.min(maxSessions, 5))
        .map((session) => session.sid);
    }

    const selectedSet = new Set(selectedSessionIds);
    const selectedMessages = [];

    for (const session of sessions) {
      if (!selectedSet.has(session.sid)) continue;
      const messages = bySession.get(session.sid) || [];
      selectedMessages.push(...messages.map((message) => ({ ...message, sessao_id: session.sid })));
    }

    selectedMessages.sort((a, b) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime());

    return res.json({
      topic,
      sessionIds: selectedSessionIds,
      messages: selectedMessages,
    });
  } catch (error) {
    console.error("[topic-conversations]", error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Erro desconhecido",
    });
  }
}
