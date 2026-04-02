-- Atualizar função consumir_bbs para usar custo_por_bb do pacote
CREATE OR REPLACE FUNCTION public.consumir_bbs(p_chatbot_id uuid, p_tokens_usados integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_chatbot RECORD;
    v_pacote RECORD;
    v_custo_base NUMERIC(12,4);
    v_bbs_consumir NUMERIC(12,2);
    v_novo_saldo NUMERIC(12,2);
BEGIN
    -- Buscar chatbot com pacote
    SELECT c.*, p.custo_por_bb, p.nome as pacote_nome
    INTO v_chatbot 
    FROM chatbots c
    LEFT JOIN pacotes p ON c.pacote_id = p.id
    WHERE c.id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado', 'bloqueado', true);
    END IF;
    
    IF v_chatbot.bloqueado THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot bloqueado por falta de saldo', 'bloqueado', true);
    END IF;
    
    -- Usar custo_por_bb do pacote como BASE do desconto
    -- Se não houver pacote, usar 0.1 como fallback
    v_custo_base := COALESCE(v_chatbot.custo_por_bb, 0.1);
    
    -- Cálculo do consumo:
    -- 1. Custo base do pacote é o MÍNIMO por mensagem
    -- 2. Para mensagens maiores (mais tokens), escala proporcionalmente
    -- Fórmula: MAX(custo_base, custo_base * (tokens / 100))
    -- Isso garante que mensagens curtas usam o custo_base
    -- e mensagens longas pagam mais proporcionalmente
    v_bbs_consumir := GREATEST(
        v_custo_base,  -- Custo mínimo = custo_por_bb do plano
        v_custo_base * (p_tokens_usados::NUMERIC / 100.0)  -- Escala com tokens
    );
    
    v_novo_saldo := COALESCE(v_chatbot.saldo_bbs, 0)::NUMERIC - v_bbs_consumir;
    
    IF v_novo_saldo < 0 THEN
        UPDATE chatbots SET bloqueado = true, atualizado_em = now() WHERE id = p_chatbot_id;
        RETURN jsonb_build_object(
            'sucesso', false, 
            'erro', 'Saldo insuficiente', 
            'bloqueado', true, 
            'saldo_atual', v_chatbot.saldo_bbs,
            'custo_base', v_custo_base
        );
    END IF;
    
    -- Atualizar com valores DECIMAIS reais
    UPDATE chatbots 
    SET saldo_bbs = v_novo_saldo, 
        bbs_consumidos = COALESCE(bbs_consumidos, 0) + v_bbs_consumir,
        ultimo_consumo = now(),
        atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Estatísticas diárias
    INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
    VALUES (p_chatbot_id, CURRENT_DATE, 1, v_bbs_consumir, p_tokens_usados)
    ON CONFLICT (chatbot_id, data) DO UPDATE
    SET mensagens_enviadas = estatisticas_chatbot.mensagens_enviadas + 1,
        bbs_consumidos = estatisticas_chatbot.bbs_consumidos + v_bbs_consumir,
        tokens_usados = estatisticas_chatbot.tokens_usados + p_tokens_usados;
    
    RETURN jsonb_build_object(
        'sucesso', true, 
        'bbs_consumidos', ROUND(v_bbs_consumir, 2), 
        'saldo_restante', ROUND(v_novo_saldo, 2),
        'bloqueado', v_novo_saldo <= 0,
        'custo_base_plano', v_custo_base,
        'pacote_nome', v_chatbot.pacote_nome
    );
END;
$function$;