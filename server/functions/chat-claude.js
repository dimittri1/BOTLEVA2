import { generateAiText } from "../lib/ai.js";
import { createInternalClient } from "../lib/internal-client.js";

function isValidUuid(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(value)
  );
}

function parseOriginContext(req, parentReferrer, pageUrl) {
  const referer = req.headers.referer || req.headers.origin || "";
  const userAgent = req.headers["user-agent"] || "";
  const forwardedFor = req.headers["x-forwarded-for"];
  const ipAddress = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : String(forwardedFor || "").split(",")[0]?.trim() || req.socket.remoteAddress || null;

  let dominio = null;
  let urlPagina = null;
  const refToUse = parentReferrer || referer;

  if (refToUse) {
    try {
      const parsed = new URL(refToUse);
      dominio = parsed.hostname;
      urlPagina = pageUrl || parsed.href;
    } catch {
      dominio = null;
      urlPagina = pageUrl || null;
    }
  }

  return { dominio, urlPagina, userAgent, ipAddress };
}

function buildSystemMessage({ chatbot, systemPrompt, urlBase, mode }) {
  let message =
    systemPrompt ||
    chatbot?.system_prompt ||
    "Você é um assistente útil e prestativo.";

  message += `\n\n=== INSTRUÇÕES DE FORMATAÇÃO OBRIGATÓRIAS ===
SEMPRE formate suas respostas seguindo este padrão visual RIGOROSO:
1. NUNCA use asteriscos (*) soltos ou duplos - Use apenas HTML
2. Para destaques importantes: <strong>texto importante</strong>
3. Para destaques críticos: <span style="color: #FF0000; font-weight: bold;">texto crítico</span>
4. Parágrafos separados: Use <p> para cada ideia/tópico
5. Listas organizadas: Use <ul><li> para listas com bullet points
6. Respostas curtas e diretas
7. Aplique SEMPRE este padrão HTML em todas as respostas.`;

  if (mode === "inicio" && chatbot?.modo_conteudos?.inicio) {
    message += `\n\nContexto do modo início: ${chatbot.modo_conteudos.inicio}`;
  } else if (mode === "ajuda" && chatbot?.modo_conteudos?.ajuda) {
    message += `\n\nContexto do modo ajuda: ${chatbot.modo_conteudos.ajuda}`;
  }

  if (urlBase || chatbot?.url_base) {
    message += `\n\nBase de conhecimento: ${urlBase || chatbot.url_base}`;
  }

  return message;
}

async function consumeBbs(supabase, chatbotId, tokens) {
  if (!chatbotId || !tokens) {
    return {
      saldoRestante: null,
      bbsConsumidos: null,
      chatbotBloqueado: false,
    };
  }

  const { data, error } = await supabase.rpc("consumir_bbs", {
    p_chatbot_id: chatbotId,
    p_tokens_usados: tokens,
  });

  if (error) {
    console.error("[chat-claude] consumir_bbs", error);
    return {
      saldoRestante: null,
      bbsConsumidos: null,
      chatbotBloqueado: false,
    };
  }

  return {
    saldoRestante: data?.saldo_restante ?? null,
    bbsConsumidos: data?.bbs_consumidos ?? null,
    chatbotBloqueado: data?.bloqueado ?? false,
  };
}

async function insertLog(supabase, table, payload) {
  const { error } = await supabase.from(table).insert(payload);
  if (error) {
    console.error(`[chat-claude] insert ${table}`, error);
  }
}

export async function chatClaude(req, res) {
  try {
    const startTime = Date.now();
    const supabase = createInternalClient();
    const {
      chatbotId,
      message,
      mode = "conversa",
      temperature = 0.7,
      systemPrompt,
      urlBase,
      userId,
      origin = "app",
      sessionId,
      parentReferrer,
      pageUrl,
    } = req.body || {};

    if (!message) {
      return res.status(400).json({ error: "Mensagem é obrigatória" });
    }

    const { dominio, urlPagina, userAgent, ipAddress } = parseOriginContext(
      req,
      parentReferrer,
      pageUrl,
    );

    let chatbot = null;
    if (chatbotId) {
      const { data, error } = await supabase
        .from("chatbots")
        .select("*")
        .eq("id", chatbotId)
        .maybeSingle();

      if (!error) {
        chatbot = data;
      }
    }

    if (chatbotId && chatbot) {
      const saldoBbs = Number(chatbot.saldo_bbs ?? 0);
      if (chatbot.bloqueado || saldoBbs <= 0) {
        return res.status(402).json({
          error: "chatbot_blocked",
          message: `O chatbot "${chatbot.nome || "Assistente"}" está temporariamente indisponível por falta de saldo de BBs. Por favor, faça uma recarga para continuar a conversa.`,
          saldo: saldoBbs,
          bloqueado: true,
        });
      }
    }

    if (chatbot?.n8n_endpoint_url) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);
        const requestPayload = {
          user_message: message,
          message,
          mode,
          chatbotId,
          userId,
          sessionId,
          source: `web_chatbot_${mode}`,
          systemPrompt: systemPrompt || chatbot.system_prompt,
          temperature,
          metadata: {
            origin,
            dominio,
            urlPagina,
            userAgent,
            ipAddress,
          },
        };

        const n8nResponse = await fetch(chatbot.n8n_endpoint_url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain;q=0.9, */*;q=0.8",
            "X-Chatbot-ID": chatbotId || "",
            "X-Source": `web_chatbot_${mode}`,
          },
          body: JSON.stringify(requestPayload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const status = n8nResponse.status;
        const rawText = await n8nResponse.text();

        if (!n8nResponse.ok) {
          throw new Error(`n8n returned error status ${status}`);
        }

        if (!rawText?.trim()) {
          throw new Error(`n8n returned status ${status} with empty body`);
        }

        let parsedJson = null;
        let botResponse = "";
        try {
          parsedJson = JSON.parse(rawText);
          botResponse =
            parsedJson.response_text ||
            parsedJson.response ||
            parsedJson.message ||
            parsedJson.text ||
            parsedJson.output ||
            parsedJson.answer ||
            parsedJson.result ||
            (typeof parsedJson === "string" ? parsedJson : JSON.stringify(parsedJson));
        } catch {
          botResponse = rawText;
        }

        if (!botResponse?.trim()) {
          botResponse = `Processamento concluído. O n8n retornou status ${status}, mas a resposta está vazia.`;
        }

        const estimatedTokens = Math.ceil(botResponse.length / 4);
        const consumo = await consumeBbs(supabase, chatbotId, estimatedTokens);
        const origemFinal = origin === "iframe" || parentReferrer || dominio ? "iframe" : "app";
        const usuarioIdFinal = isValidUuid(userId) ? userId : null;
        const latencia = Date.now() - startTime;

        if (chatbotId) {
          await insertLog(supabase, "logs_n8n", {
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            sessao_id: sessionId || null,
            mensagem: message,
            payload: requestPayload,
            status_http: status,
            sucesso: true,
            resposta_texto: botResponse,
            resposta_json: parsedJson,
            latencia_ms: latencia,
            erro: null,
            fallback_ativado: false,
            dominio: dominio || (origemFinal === "app" ? "app-interno" : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
          });

          await insertLog(supabase, "logs_chatbot", {
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            mensagem: message,
            resposta: botResponse,
            modo: mode,
            origem: origemFinal,
            dominio: dominio || (origemFinal === "app" ? "app-interno" : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
            sessao_id: sessionId || null,
            tokens: estimatedTokens,
            latencia_ms: latencia,
            bb_consumido: consumo.bbsConsumidos ?? Math.max(0.1, estimatedTokens / 100),
          });
        }

        return res.json({
          response: botResponse,
          tokens: estimatedTokens,
          saldo_restante: consumo.saldoRestante,
          bbs_consumidos: consumo.bbsConsumidos,
          bloqueado: consumo.chatbotBloqueado,
          source: "n8n",
        });
      } catch (n8nError) {
        const errorMessage =
          n8nError?.name === "AbortError"
            ? "n8n endpoint timeout (30s)"
            : `n8n endpoint error: ${n8nError.message}`;
        const origemFinal = origin === "iframe" || parentReferrer || dominio ? "iframe" : "app";
        const usuarioIdFinal = isValidUuid(userId) ? userId : null;

        if (chatbotId) {
          await insertLog(supabase, "logs_n8n", {
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            sessao_id: sessionId || null,
            mensagem: message,
            payload: {
              message,
              mode,
              chatbotId,
              userId,
              sessionId,
              systemPrompt: systemPrompt || chatbot?.system_prompt,
              temperature,
              metadata: { origin, dominio, urlPagina, userAgent, ipAddress },
            },
            status_http: null,
            sucesso: false,
            resposta_texto: null,
            resposta_json: null,
            latencia_ms: Date.now() - startTime,
            erro: errorMessage,
            fallback_ativado: true,
            dominio: dominio || (origemFinal === "app" ? "app-interno" : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
          });

          await insertLog(supabase, "logs_chatbot", {
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            mensagem: message,
            resposta: `[ERRO n8n - Fallback para IA] ${errorMessage}`,
            modo: mode,
            origem: origemFinal,
            dominio: dominio || (origemFinal === "app" ? "app-interno" : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
            sessao_id: sessionId || null,
            tokens: 0,
            latencia_ms: Date.now() - startTime,
          });
        }
      }
    }

    const systemMessage = buildSystemMessage({
      chatbot,
      systemPrompt,
      urlBase,
      mode,
    });

    const conversationHistory = [];
    if (chatbotId && sessionId) {
      const { data: historyData } = await supabase
        .from("logs_chatbot")
        .select("mensagem, resposta, criado_em")
        .eq("chatbot_id", chatbotId)
        .eq("sessao_id", sessionId)
        .order("criado_em", { ascending: false })
        .limit(10);

      (historyData || [])
        .slice()
        .reverse()
        .forEach((log) => {
          if (log.mensagem) {
            conversationHistory.push({ role: "user", content: log.mensagem });
          }
          if (log.resposta) {
            conversationHistory.push({ role: "assistant", content: log.resposta });
          }
        });
    }

    conversationHistory.push({ role: "user", content: message });

    const aiResult = await generateAiText({
      systemInstruction: systemMessage,
      messages: conversationHistory,
      temperature: Math.min(Number(temperature) || 0.7, 0.4),
      maxTokens: 800,
    });
    const botResponse =
      aiResult.text || "Desculpe, não consegui processar sua mensagem.";
    const totalTokens =
      Number(aiResult.usage?.totalTokens || 0) ||
      Math.ceil(
        (
          JSON.stringify(conversationHistory).length +
          String(systemMessage || "").length +
          String(botResponse || "").length
        ) / 4,
      );

    const consumo = await consumeBbs(supabase, chatbotId, totalTokens);
    const origemFinal = origin === "iframe" || parentReferrer || dominio ? "iframe" : "app";
    const usuarioIdFinal = isValidUuid(userId) ? userId : null;

    if (chatbotId) {
      await insertLog(supabase, "logs_chatbot", {
        chatbot_id: chatbotId,
        usuario_id: usuarioIdFinal,
        mensagem: message,
        resposta: botResponse,
        modo: mode,
        origem: origemFinal,
        dominio: dominio || (origemFinal === "app" ? "app-interno" : null),
        url_pagina: urlPagina,
        user_agent: userAgent,
        ip_address: ipAddress,
        sessao_id: sessionId || null,
        tokens: totalTokens,
        latencia_ms: Date.now() - startTime,
        bb_consumido: consumo.bbsConsumidos ?? Math.max(0.1, totalTokens / 100),
      });
    }

    return res.json({
      response: botResponse,
      tokens: aiResult.usage?.outputTokens || totalTokens,
      saldo_restante: consumo.saldoRestante,
      bbs_consumidos: consumo.bbsConsumidos,
      bloqueado: consumo.chatbotBloqueado,
      source: aiResult.provider,
      model: aiResult.model,
      fallback_from: aiResult.fallbackFrom || null,
    });
  } catch (error) {
    console.error("[chat-claude]", error);
    return res.status(500).json({
      error: "Erro interno do servidor",
      details: error instanceof Error ? error.message : "Erro desconhecido",
    });
  }
}
