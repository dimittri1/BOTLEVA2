-- Atualizar função consumir_bbs para consumo fracionário (0.1 BB mínimo)
CREATE OR REPLACE FUNCTION public.consumir_bbs(p_chatbot_id uuid, p_tokens_usados integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_chatbot RECORD;
    v_bbs_consumir NUMERIC(10,2);
    v_novo_saldo NUMERIC(10,2);
BEGIN
    -- Obter chatbot
    SELECT * INTO v_chatbot FROM chatbots WHERE id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado', 'bloqueado', true);
    END IF;
    
    IF v_chatbot.bloqueado THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot bloqueado por falta de saldo', 'bloqueado', true);
    END IF;
    
    -- Calcular BBs a consumir baseado em tokens (consumo fracionário: 0.01 BB por token, mínimo 0.1)
    v_bbs_consumir := GREATEST(0.1, (p_tokens_usados::NUMERIC / 100));
    v_novo_saldo := v_chatbot.saldo_bbs::NUMERIC - v_bbs_consumir;
    
    -- Verificar se tem saldo
    IF v_novo_saldo < 0 THEN
        UPDATE chatbots SET bloqueado = true, atualizado_em = now() WHERE id = p_chatbot_id;
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Saldo insuficiente', 'bloqueado', true, 'saldo_atual', v_chatbot.saldo_bbs);
    END IF;
    
    -- Consumir BBs (arredondando para baixo para inteiro no saldo)
    UPDATE chatbots 
    SET saldo_bbs = FLOOR(v_novo_saldo)::INTEGER, 
        bbs_consumidos = COALESCE(bbs_consumidos, 0) + CEIL(v_bbs_consumir)::INTEGER,
        ultimo_consumo = now(),
        atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Atualizar estatísticas do dia
    INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
    VALUES (p_chatbot_id, CURRENT_DATE, 1, CEIL(v_bbs_consumir)::INTEGER, p_tokens_usados)
    ON CONFLICT (chatbot_id, data) DO UPDATE
    SET mensagens_enviadas = estatisticas_chatbot.mensagens_enviadas + 1,
        bbs_consumidos = estatisticas_chatbot.bbs_consumidos + CEIL(v_bbs_consumir)::INTEGER,
        tokens_usados = estatisticas_chatbot.tokens_usados + p_tokens_usados;
    
    RETURN jsonb_build_object(
        'sucesso', true, 
        'bbs_consumidos', ROUND(v_bbs_consumir, 2), 
        'saldo_restante', FLOOR(v_novo_saldo)::INTEGER,
        'bloqueado', FLOOR(v_novo_saldo)::INTEGER <= 0
    );
END;
$function$;