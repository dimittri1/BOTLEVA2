import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', // Service role para chamar funções
);

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const startTime = Date.now();
    
    const { 
      chatbotId, 
      message, 
      mode = 'conversa', 
      temperature = 0.7, 
      systemPrompt, 
      urlBase,
      userId,
      origin = 'app',
      sessionId,
      parentReferrer,
      pageUrl
    } = await req.json();

    // Capturar informações de origem para tracking real
    const referer = req.headers.get('referer') || req.headers.get('origin') || '';
    const userAgent = req.headers.get('user-agent') || '';
    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;
    
    // Extrair domínio do parentReferrer (prioritário) ou referer
    let dominio = null;
    let urlPagina = null;
    
    const refToUse = parentReferrer || referer;
    if (refToUse) {
      try {
        const url = new URL(refToUse);
        dominio = url.hostname;
        urlPagina = pageUrl || url.href;
      } catch (e) {
        console.log('Error parsing referrer:', e);
      }
    }

    console.log('Chat request:', { 
      chatbotId, 
      mode, 
      temperature, 
      userId, 
      origin, 
      dominio,
      sessionId 
    });

    // ========== VERIFICAR SALDO DE BBs ANTES DE PROCESSAR ==========
    if (chatbotId) {
      const { data: chatbotData, error: chatbotError } = await supabase
        .from('chatbots')
        .select('id, saldo_bbs, bloqueado, nome')
        .eq('id', chatbotId)
        .maybeSingle();
      
      if (chatbotError) {
        console.error('Erro ao verificar chatbot:', chatbotError);
      } else if (chatbotData) {
        console.log('Verificação de saldo:', { 
          chatbotId, 
          saldo: chatbotData.saldo_bbs, 
          bloqueado: chatbotData.bloqueado 
        });
        
        // Se chatbot está bloqueado ou sem saldo, retornar erro
        if (chatbotData.bloqueado || (chatbotData.saldo_bbs !== null && chatbotData.saldo_bbs <= 0)) {
          console.log('Chatbot bloqueado por falta de BBs:', chatbotId);
          return new Response(
            JSON.stringify({ 
              error: 'chatbot_blocked',
              message: `O chatbot "${chatbotData.nome || 'Assistente'}" está temporariamente indisponível por falta de saldo de BBs. Por favor, faça uma recarga para continuar a conversa.`,
              saldo: chatbotData.saldo_bbs || 0,
              bloqueado: true
            }),
            { 
              status: 402, // Payment Required
              headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
            }
          );
        }
      }
    }

    // Get Claude API key
    const claudeApiKey = Deno.env.get('CLAUDE_API_KEY');
    if (!claudeApiKey) {
      console.error('CLAUDE_API_KEY not found in environment variables');
      throw new Error('Claude API key not configured');
    }

    // Fetch chatbot data
    let chatbot;
    if (chatbotId) {
      const { data, error } = await supabase
        .from('chatbots')
        .select('*')
        .eq('id', chatbotId)
        .maybeSingle();
      
      if (error) {
        console.error('Error fetching chatbot:', error);
      } else {
        chatbot = data;
      }
    }

    // Check if chatbot has n8n endpoint configured
    if (chatbot?.n8n_endpoint_url) {
      console.log('Using n8n endpoint:', chatbot.n8n_endpoint_url);
      
      try {
        // Create abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

        // Prepare payload for n8n (matches expected keys from workflow)
        const requestPayload = {
          // Keys commonly used in n8n workflows
          user_message: message,            // primary field expected by n8n
          message,                          // keep original for compatibility
          mode,
          chatbotId,
          userId,
          sessionId,
          source: `web_chatbot_${mode}`,    // align with working offline example
          systemPrompt: systemPrompt || chatbot?.system_prompt,
          temperature,
          metadata: {
            origin,
            dominio,
            urlPagina,
            userAgent,
            ipAddress
          }
        };

        const n8nResponse = await fetch(chatbot.n8n_endpoint_url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/plain;q=0.9, */*;q=0.8',
            'X-Chatbot-ID': chatbotId || '',
            'X-Source': `web_chatbot_${mode}`
          },
          body: JSON.stringify(requestPayload),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        const status = n8nResponse.status;
        const rawText = await n8nResponse.text();

        console.log('n8n response received:', {
          status,
          responseLength: rawText.length,
          preview: rawText.substring(0, 200)
        });

        // Success criteria: HTTP 200-299 and non-empty body
        if (!n8nResponse.ok) {
          throw new Error(`n8n returned error status ${status}`);
        }

        if (!rawText || rawText.trim().length === 0) {
          throw new Error(`n8n returned status ${status} with empty body`);
        }

        // Extract bot response (inspired by working offline code)
        let botResponse = '';
        let parsedJson: any = null;

        try {
          // Try to parse as JSON first
          parsedJson = JSON.parse(rawText);
          console.log('n8n response parsed as JSON:', Object.keys(parsedJson));
          
          // Try multiple possible field names (matching offline code pattern)
          botResponse = parsedJson.response_text || 
                       parsedJson.response || 
                       parsedJson.message || 
                       parsedJson.text || 
                       parsedJson.output || 
                       parsedJson.answer ||
                       parsedJson.result ||
                       (typeof parsedJson === 'string' ? parsedJson : JSON.stringify(parsedJson));
        } catch (e) {
          // If JSON parsing fails, use raw text (matching offline code)
          console.log('n8n response is plain text, not JSON');
          botResponse = rawText;
        }

        // Final safety check (matching offline code fallback)
        if (!botResponse || botResponse === 'null' || botResponse === 'undefined' || botResponse.trim() === '') {
          botResponse = `Processamento concluído. O n8n retornou status ${status}, mas a resposta está vazia.`;
          console.warn('n8n returned empty response after parsing');
        }

        console.log('Final bot response extracted:', {
          length: botResponse.length,
          preview: botResponse.substring(0, 200)
        });

        // ========== CONSUMIR BBs APÓS RESPOSTA n8n ==========
        const estimatedTokens = Math.ceil(botResponse.length / 4); // Estimativa de tokens
        let saldoRestanteN8n: number | null = null;
        let bbsConsumidosN8n: number | null = null;
        let chatbotBloqueadoN8n = false;
        
        if (chatbotId) {
          const { data: consumoResult, error: consumoError } = await supabase
            .rpc('consumir_bbs', { 
              p_chatbot_id: chatbotId, 
              p_tokens_usados: estimatedTokens 
            });
          
          if (consumoError) {
            console.error('Erro ao consumir BBs:', consumoError);
          } else {
            console.log('BBs consumidos (n8n):', consumoResult);
            const result = consumoResult as { sucesso: boolean; bbs_consumidos?: number; saldo_restante?: number; bloqueado?: boolean };
            if (result) {
              saldoRestanteN8n = result.saldo_restante ?? null;
              bbsConsumidosN8n = result.bbs_consumidos ?? null;
              chatbotBloqueadoN8n = result.bloqueado ?? false;
            }
          }
        }

        // Log successful n8n attempt in dedicated table + main logs
        if (chatbotId) {
          const endTime = Date.now();
          const latencia = endTime - startTime;
          const isValidUuid = (v: string | null | undefined): v is string => 
            typeof v === 'string' && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(v);
          const usuarioIdFinal = isValidUuid(userId) ? userId : null;
          const origemFinal = (origin === 'iframe' || parentReferrer || dominio) ? 'iframe' : 'app';

          // Detailed n8n logs
          await supabase.from('logs_n8n').insert({
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            sessao_id: sessionId || null,
            mensagem: message,
            payload: requestPayload as any,
            status_http: status,
            sucesso: true,
            resposta_texto: botResponse,
            resposta_json: parsedJson,
            latencia_ms: latencia,
            erro: null,
            fallback_ativado: false,
            dominio: dominio || (origemFinal === 'app' ? 'app-interno' : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress
          } as any);

          // Main logs (conversation) - include bb_consumido for real tracking
          await supabase.from('logs_chatbot').insert({
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            mensagem: message,
            resposta: botResponse, // show EXACT n8n response
            modo: mode,
            origem: origemFinal,
            dominio: dominio || (origemFinal === 'app' ? 'app-interno' : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
            sessao_id: sessionId || null,
            tokens: estimatedTokens,
            latencia_ms: latencia,
            bb_consumido: bbsConsumidosN8n ?? Math.max(0.1, estimatedTokens / 100)
          });

          console.log('n8n conversation logged successfully', {
            chatbotId,
            latencia,
            responseLength: botResponse.length,
            status,
            tokensEstimados: estimatedTokens
          });
        }

        return new Response(
          JSON.stringify({ 
            response: botResponse,
            tokens: estimatedTokens,
            saldo_restante: saldoRestanteN8n,
            bbs_consumidos: bbsConsumidosN8n,
            bloqueado: chatbotBloqueadoN8n,
            source: 'n8n'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (n8nError: any) {
        const errorMessage = n8nError.name === 'AbortError' 
          ? 'n8n endpoint timeout (30s)' 
          : `n8n endpoint error: ${n8nError.message}`;
        
        console.error('n8n endpoint failed, falling back to Claude:', errorMessage);
        
        // Log n8n failure with detailed information (dedicated table + main log entry about fallback)
        if (chatbotId) {
          const isValidUuid = (v: string | null | undefined): v is string => 
            typeof v === 'string' && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(v);
          const usuarioIdFinal = isValidUuid(userId) ? userId : null;
          const origemFinal = (origin === 'iframe' || parentReferrer || dominio) ? 'iframe' : 'app';

          try {
            await supabase.from('logs_n8n').insert({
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
                metadata: { origin, dominio, urlPagina, userAgent, ipAddress }
              } as any,
              status_http: null,
              sucesso: false,
              resposta_texto: null,
              resposta_json: null,
              latencia_ms: Date.now() - startTime,
              erro: errorMessage,
              fallback_ativado: true,
              dominio: dominio || (origemFinal === 'app' ? 'app-interno' : null),
              url_pagina: urlPagina,
              user_agent: userAgent,
              ip_address: ipAddress
            } as any);
          } catch (e) {
            console.error('Erro ao registrar logs_n8n (falha):', e);
          }
          
          await supabase.from('logs_chatbot').insert({
            chatbot_id: chatbotId,
            usuario_id: usuarioIdFinal,
            mensagem: message,
            resposta: `[ERRO n8n - Fallback para Claude] ${errorMessage}`,
            modo: mode,
            origem: origemFinal,
            dominio: dominio || (origemFinal === 'app' ? 'app-interno' : null),
            url_pagina: urlPagina,
            user_agent: userAgent,
            ip_address: ipAddress,
            sessao_id: sessionId || null,
            tokens: 0,
            latencia_ms: Date.now() - startTime
          });
        }
        // Continue to Claude API fallback below
        console.log('Proceeding with Claude API fallback...');
      }
    }

    // Build system message
    let systemMessage = systemPrompt || chatbot?.system_prompt || 'Você é um assistente útil e prestativo.';
    
    // Add universal formatting instructions for visual enhancement
    systemMessage += `\n\n=== INSTRUÇÕES DE FORMATAÇÃO OBRIGATÓRIAS ===
SEMPRE formate suas respostas seguindo este padrão visual RIGOROSO:

1. **NUNCA use asteriscos (*) soltos ou duplos** - Use apenas HTML
2. Para **destaques importantes**: <strong>texto importante</strong>
3. Para **destaques críticos**: <span style="color: #FF0000; font-weight: bold;">texto crítico</span>
4. **Parágrafos separados**: Use <p> para cada ideia/tópico
5. **Listas organizadas**: Use <ul><li> para listas com bullet points
6. **Respostas curtas e diretas** - máximo 3-4 parágrafos
7. **Espaçamento adequado** entre seções

FORMATO OBRIGATÓRIO para respostas:
<p><strong>Tópico Principal:</strong> Explicação clara e direta.</p>

<p>Para <span style="color: #FF0000; font-weight: bold;">informações críticas</span>, destaque em vermelho.</p>

<p><strong>Benefícios principais:</strong></p>
<ul>
<li><strong>Eficiência:</strong> Descrição breve</li>
<li><strong>Qualidade:</strong> Descrição breve</li>
<li><strong>Suporte:</strong> Descrição breve</li>
</ul>

<p><strong>Conclusão:</strong> Resumo final <span style="color: #FF0000; font-weight: bold;">destacado</span>.</p>

**PROIBIDO:**
- Usar * ou ** para formatação
- Blocos de texto sem parágrafos
- Respostas muito longas
- Caracteres soltos ou mal formatados

Aplique SEMPRE este padrão HTML em todas as respostas.`;
    
    // Add mode-specific context
    if (mode === 'inicio' && chatbot?.modo_conteudos?.inicio) {
      systemMessage += `\n\nContexto do modo início: ${chatbot.modo_conteudos.inicio}`;
    } else if (mode === 'ajuda' && chatbot?.modo_conteudos?.ajuda) {
      systemMessage += `\n\nContexto do modo ajuda: ${chatbot.modo_conteudos.ajuda}`;
    }

    // Add URL base context if provided
    if (urlBase || chatbot?.url_base) {
      systemMessage += `\n\nBase de conhecimento: ${urlBase || chatbot.url_base}`;
    }

    console.log('Using system message:', systemMessage);

    // ========== BUSCAR HISTÓRICO DE CONVERSAS DA SESSÃO ==========
    let conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    
    if (chatbotId && sessionId) {
      try {
        // Buscar as ÚLTIMAS interações desta sessão (para manter contexto recente)
        const { data: historyDataRaw, error: historyError } = await supabase
          .from('logs_chatbot')
          .select('mensagem, resposta, criado_em')
          .eq('chatbot_id', chatbotId)
          .eq('sessao_id', sessionId)
          .order('criado_em', { ascending: false })
          .limit(10);

        const historyData = (historyDataRaw || []).slice().reverse();
        
        if (historyError) {
          console.error('Erro ao buscar histórico:', historyError);
        } else if (historyData && historyData.length > 0) {
          console.log(`Histórico encontrado: ${historyData.length} mensagens anteriores`);
          
          // Converter logs em formato de mensagens para Claude
          for (const log of historyData) {
            if (log.mensagem) {
              conversationHistory.push({ role: 'user', content: log.mensagem });
            }
            if (log.resposta) {
              conversationHistory.push({ role: 'assistant', content: log.resposta });
            }
          }
        }
      } catch (histError) {
        console.error('Erro ao processar histórico:', histError);
        // Continuar sem histórico se houver erro
      }
    }
    
    // Adicionar mensagem atual ao final do histórico
    conversationHistory.push({ role: 'user', content: message });
    
    console.log('Enviando para Claude com', conversationHistory.length, 'mensagens no histórico');

    // Call Claude API with optimized configuration for speed
    const claudeResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': claudeApiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-20241022', // Use fastest Claude model
        max_tokens: 800, // Increased slightly for better responses with context
        temperature: Math.min(temperature, 0.4), // Slightly higher for more natural conversation
        system: systemMessage,
        messages: conversationHistory
      })
    });

    if (!claudeResponse.ok) {
      const errorText = await claudeResponse.text();
      console.error('Claude API error:', errorText);
      throw new Error(`Claude API error: ${claudeResponse.status} ${errorText}`);
    }

    const claudeData = await claudeResponse.json();
    const botResponse = claudeData.content[0]?.text || 'Desculpe, não consegui processar sua mensagem.';
    const totalTokens = (claudeData.usage?.input_tokens || 0) + (claudeData.usage?.output_tokens || 0);

    console.log('Claude response received, length:', botResponse.length, 'tokens:', totalTokens);

    // ========== CONSUMIR BBs APÓS RESPOSTA Claude ==========
    let saldoRestante: number | null = null;
    let bbsConsumidos: number | null = null;
    let chatbotBloqueado = false;
    
    if (chatbotId) {
      const { data: consumoResult, error: consumoError } = await supabase
        .rpc('consumir_bbs', { 
          p_chatbot_id: chatbotId, 
          p_tokens_usados: totalTokens 
        });
      
      if (consumoError) {
        console.error('Erro ao consumir BBs:', consumoError);
      } else {
        console.log('BBs consumidos (Claude):', consumoResult);
        const result = consumoResult as { sucesso: boolean; bbs_consumidos?: number; saldo_restante?: number; bloqueado?: boolean };
        if (result) {
          saldoRestante = result.saldo_restante ?? null;
          bbsConsumidos = result.bbs_consumidos ?? null;
          chatbotBloqueado = result.bloqueado ?? false;
        }
      }
    }

    // Log the conversation with full tracking information
    if (chatbotId) {
      try {
        const endTime = Date.now();
        const latencia = endTime - startTime;
        
        // Validar UUID do usuário
        const isValidUuid = (v: string | null | undefined): v is string => 
          typeof v === 'string' && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(v);
        const usuarioIdFinal = isValidUuid(userId) ? userId : null;
        const origemFinal = (origin === 'iframe' || parentReferrer || dominio) ? 'iframe' : 'app';
        
        // Include bb_consumido for real consumption tracking
        await supabase.from('logs_chatbot').insert({
          chatbot_id: chatbotId,
          usuario_id: usuarioIdFinal,
          mensagem: message,
          resposta: botResponse,
          modo: mode,
          origem: origemFinal,
          dominio: dominio || (origemFinal === 'app' ? 'app-interno' : null),
          url_pagina: urlPagina,
          user_agent: userAgent,
          ip_address: ipAddress,
          sessao_id: sessionId || null,
          tokens: totalTokens,
          latencia_ms: latencia,
          bb_consumido: bbsConsumidos ?? Math.max(0.1, totalTokens / 100)
        });

        console.log('Conversation logged:', {
          chatbotId,
          userId: userId || 'anonymous',
          dominio: dominio || 'app-interno',
          origem: origin === 'iframe' || dominio ? 'iframe' : 'app',
          tokens: totalTokens,
          latencia
        });
      } catch (logError) {
        console.error('Error logging conversation:', logError);
        // Continue even if logging fails
      }
    }

    return new Response(
      JSON.stringify({ 
        response: botResponse,
        tokens: claudeData.usage?.output_tokens || 0,
        saldo_restante: saldoRestante,
        bbs_consumidos: bbsConsumidos,
        bloqueado: chatbotBloqueado,
        source: 'claude'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in chat-claude function:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Erro interno do servidor',
        details: error?.message || 'Erro desconhecido'
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
