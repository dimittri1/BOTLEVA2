import { chatClaude } from "../functions/chat-claude.js";
import { extractTopics } from "../functions/extract-topics.js";
import { generateChatbotContent } from "../functions/generate-chatbot-content.js";
import { generateMonthlySummary } from "../functions/generate-monthly-summary.js";
import { summarizeLogs } from "../functions/summarize-logs.js";
import { topicConversations } from "../functions/topic-conversations.js";
import { closePool, query } from "../lib/database.js";

function createReq(body = {}, extras = {}) {
  return {
    body,
    headers: extras.headers || {},
    socket: { remoteAddress: "127.0.0.1" },
  };
}

function invokeHandler(handler, body, extras = {}) {
  return new Promise((resolve) => {
    const result = {
      status: 200,
      payload: null,
    };

    const res = {
      status(code) {
        result.status = code;
        return this;
      },
      json(payload) {
        result.payload = payload;
        resolve(result);
        return this;
      },
    };

    Promise.resolve(handler(createReq(body, extras), res)).catch((error) => {
      resolve({
        status: 500,
        payload: { error: error instanceof Error ? error.message : "Erro desconhecido" },
      });
    });
  });
}

async function loadFixtures() {
  const counts = await query(`
    SELECT
      (SELECT COUNT(*)::int FROM public.usuarios) AS usuarios,
      (SELECT COUNT(*)::int FROM public.chatbots) AS chatbots
  `);

  const chatbotResult = await query(`
    SELECT c.id, c.nome, COUNT(l.id)::int AS total_logs
    FROM public.chatbots c
    JOIN public.logs_chatbot l ON l.chatbot_id = c.id
    WHERE COALESCE(c.saldo_bbs, 0) > 0
      AND COALESCE(c.bloqueado, false) = false
    GROUP BY c.id, c.nome
    ORDER BY COUNT(l.id) DESC, c.nome ASC
    LIMIT 1
  `);

  const chatbot = chatbotResult.rows[0];
  if (!chatbot) {
    throw new Error("Nenhum chatbot com saldo e logs foi encontrado para teste");
  }

  const sessionResult = await query(
    `
      SELECT sessao_id, criado_em
      FROM public.logs_chatbot
      WHERE chatbot_id = $1
        AND sessao_id IS NOT NULL
      ORDER BY criado_em DESC
      LIMIT 1
    `,
    [chatbot.id],
  );

  const latestLogResult = await query(
    `
      SELECT criado_em
      FROM public.logs_chatbot
      WHERE chatbot_id = $1
      ORDER BY criado_em DESC
      LIMIT 1
    `,
    [chatbot.id],
  );

  const userResult = await query(`
    SELECT id, nome, email
    FROM public.usuarios
    ORDER BY CASE WHEN tipo = 'admin' THEN 0 ELSE 1 END, nome ASC
    LIMIT 1
  `);

  const latestLogAt = new Date(latestLogResult.rows[0]?.criado_em || Date.now());

  return {
    counts: counts.rows[0],
    chatbot,
    sessionId: sessionResult.rows[0]?.sessao_id || null,
    latestLogAt,
    user: userResult.rows[0] || null,
  };
}

async function main() {
  const fixtures = await loadFixtures();
  const routeTestSessionId = `teste-gemini-${Date.now()}`;
  const monthlyTarget = new Date();

  const contentResult = await invokeHandler(generateChatbotContent, {
    mode: "inicio",
    prompt: "Crie um bloco HTML curto com CTA e uma secao de destaque.",
    chatbotName: fixtures.chatbot.nome,
    systemPrompt: "Assistente comercial com foco em apresentacao clara.",
  });

  const chatResult = await invokeHandler(
    chatClaude,
    {
      chatbotId: fixtures.chatbot.id,
      message: "Quero saber precos dos servicos e como contactar voces. Responde em uma frase curta.",
      mode: "conversa",
      origin: "app",
      sessionId: routeTestSessionId,
      userId: fixtures.user?.id || null,
    },
    {
      headers: {
        origin: "http://localhost:3000",
        referer: "http://localhost:3000/chatbots",
        "user-agent": "botleva-ai-route-test",
      },
    },
  );

  const topicsResult = await invokeHandler(extractTopics, {
    chatbotId: fixtures.chatbot.id,
    forceRefresh: true,
  });

  const selectedTopic =
    topicsResult.payload?.topics?.[0]?.tema || "Informacoes e duvidas gerais";

  const topicConversationsResult = await invokeHandler(topicConversations, {
    chatbotId: fixtures.chatbot.id,
    topic: selectedTopic,
    maxSessions: 5,
  });

  const monthlySummaryResult = await invokeHandler(generateMonthlySummary, {
    chatbotId: fixtures.chatbot.id,
    mes: monthlyTarget.getUTCMonth() + 1,
    ano: monthlyTarget.getUTCFullYear(),
    forceRegenerate: true,
  });

  const summarizeResult = await invokeHandler(summarizeLogs, {
    chatbotId: fixtures.chatbot.id,
    filterType: "session",
    sessionId: routeTestSessionId,
  });

  const results = {
    counts: fixtures.counts,
    fixture: {
      chatbotId: fixtures.chatbot.id,
      chatbotName: fixtures.chatbot.nome,
      sessionId: routeTestSessionId,
      userId: fixtures.user?.id || null,
    },
    generateChatbotContent: {
      status: contentResult.status,
      source: contentResult.payload?.source || null,
      model: contentResult.payload?.model || null,
      contentLength: String(contentResult.payload?.content || "").length,
    },
    extractTopics: {
      status: topicsResult.status,
      total: Array.isArray(topicsResult.payload?.topics) ? topicsResult.payload.topics.length : 0,
      firstTopic: selectedTopic,
    },
    topicConversations: {
      status: topicConversationsResult.status,
      sessions: Array.isArray(topicConversationsResult.payload?.sessionIds)
        ? topicConversationsResult.payload.sessionIds.length
        : 0,
      messages: Array.isArray(topicConversationsResult.payload?.messages)
        ? topicConversationsResult.payload.messages.length
        : 0,
    },
    generateMonthlySummary: {
      status: monthlySummaryResult.status,
      summaryId: monthlySummaryResult.payload?.summary?.id || null,
      themes:
        monthlySummaryResult.payload?.summary?.temas_principais ||
        monthlySummaryResult.payload?.summary?.temasPrincipais ||
        [],
    },
    summarizeLogs: {
      status: summarizeResult.status,
      source: summarizeResult.payload?.source || null,
      model: summarizeResult.payload?.model || null,
      summaryLength: String(summarizeResult.payload?.summary || "").length,
    },
    chatClaude: {
      status: chatResult.status,
      source: chatResult.payload?.source || null,
      model: chatResult.payload?.model || null,
      fallbackFrom: chatResult.payload?.fallback_from || null,
      responseLength: String(chatResult.payload?.response || "").length,
      saldoRestante: chatResult.payload?.saldo_restante ?? null,
    },
  };

  console.log(JSON.stringify(results, null, 2));

  const failures = Object.entries(results)
    .filter(([key, value]) => key !== "counts" && key !== "fixture" && value?.status >= 400)
    .map(([key]) => key);

  if (failures.length) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
