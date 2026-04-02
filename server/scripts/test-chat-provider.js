import { chatClaude } from "../functions/chat-claude.js";
import { closePool, query } from "../lib/database.js";

function invokeHandler(handler, body) {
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

    Promise.resolve(
      handler(
        {
          body,
          headers: {
            origin: "http://localhost:3000",
            referer: "http://localhost:3000/chatbots",
            "user-agent": "botleva-chat-provider-test",
          },
          socket: { remoteAddress: "127.0.0.1" },
        },
        res,
      ),
    ).catch((error) => {
      resolve({
        status: 500,
        payload: { error: error instanceof Error ? error.message : "Erro desconhecido" },
      });
    });
  });
}

async function main() {
  const chatbotResult = await query(`
    SELECT id, nome
    FROM public.chatbots
    WHERE COALESCE(saldo_bbs, 0) > 0
      AND COALESCE(bloqueado, false) = false
      AND COALESCE(NULLIF(n8n_endpoint_url, ''), '') = ''
    ORDER BY nome ASC
    LIMIT 1
  `);

  const userResult = await query(`
    SELECT id
    FROM public.usuarios
    ORDER BY CASE WHEN tipo = 'admin' THEN 0 ELSE 1 END, nome ASC
    LIMIT 1
  `);

  const chatbot = chatbotResult.rows[0];
  if (!chatbot) {
    throw new Error("Nenhum chatbot sem n8n foi encontrado para validar Gemini");
  }

  const result = await invokeHandler(chatClaude, {
    chatbotId: chatbot.id,
    message: "Responde apenas com uma frase curta de boas-vindas.",
    mode: "conversa",
    origin: "app",
    sessionId: `test-direct-llm-${Date.now()}`,
    userId: userResult.rows[0]?.id || null,
  });

  console.log(
    JSON.stringify(
      {
        chatbotId: chatbot.id,
        chatbotName: chatbot.nome,
        status: result.status,
        source: result.payload?.source || null,
        model: result.payload?.model || null,
        fallbackFrom: result.payload?.fallback_from || null,
        response: result.payload?.response || null,
      },
      null,
      2,
    ),
  );

  if (result.status >= 400) {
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
