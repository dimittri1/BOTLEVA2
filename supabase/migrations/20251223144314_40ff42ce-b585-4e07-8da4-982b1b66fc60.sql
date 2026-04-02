-- =====================================================
-- MIGRAÇÃO PARTE 3: Backfill e consumir_bbs atualizado
-- =====================================================

-- 7. Criar RPC para backfill de consumo histórico (corrigida)
CREATE OR REPLACE FUNCTION public.backfill_chatbot_consumption(p_chatbot_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_chatbot RECORD;
    v_total_tokens BIGINT;
    v_total_bbs NUMERIC;
    v_mensagens_count BIGINT;
    v_starter_id UUID;
    v_starter_bbs INTEGER;
    v_saldo_inicial INTEGER;
    v_novo_saldo INTEGER;
    v_bloqueado BOOLEAN;
BEGIN
    -- Buscar chatbot
    SELECT c.*, p.bbs_incluidos 
    INTO v_chatbot 
    FROM chatbots c
    LEFT JOIN pacotes p ON c.pacote_id = p.id
    WHERE c.id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado');
    END IF;
    
    -- Calcular consumo total a partir dos logs
    SELECT 
        COUNT(*),
        COALESCE(SUM(tokens), 0),
        COALESCE(SUM(GREATEST(0.1, tokens::NUMERIC / 100)), 0)
    INTO v_mensagens_count, v_total_tokens, v_total_bbs
    FROM logs_chatbot
    WHERE chatbot_id = p_chatbot_id;
    
    -- Se não tem mensagens, nada a fazer
    IF v_mensagens_count = 0 THEN
        RETURN jsonb_build_object(
            'sucesso', true, 
            'mensagem', 'Nenhuma mensagem para processar',
            'mensagens', 0,
            'bbs_calculados', 0
        );
    END IF;
    
    -- Atualizar bb_consumido em cada log que não tem valor
    UPDATE logs_chatbot
    SET bb_consumido = GREATEST(0.1, tokens::NUMERIC / 100)
    WHERE chatbot_id = p_chatbot_id
    AND (bb_consumido IS NULL OR bb_consumido = 0);
    
    -- Se não tem pacote, atribuir Starter
    IF v_chatbot.pacote_id IS NULL THEN
        SELECT id, bbs_incluidos INTO v_starter_id, v_starter_bbs 
        FROM pacotes WHERE tipo = 'starter' LIMIT 1;
        
        IF v_starter_id IS NOT NULL THEN
            UPDATE chatbots 
            SET pacote_id = v_starter_id
            WHERE id = p_chatbot_id;
            
            v_chatbot.bbs_incluidos := v_starter_bbs;
        END IF;
    END IF;
    
    -- Calcular novo saldo (pacote inicial - consumo histórico)
    v_saldo_inicial := COALESCE(v_chatbot.bbs_incluidos, 5000);
    v_novo_saldo := GREATEST(0, v_saldo_inicial - CEIL(v_total_bbs)::INTEGER);
    v_bloqueado := v_novo_saldo <= 0;
    
    -- Atualizar chatbot com consumo real
    UPDATE chatbots
    SET 
        saldo_bbs = v_novo_saldo,
        bbs_consumidos = CEIL(v_total_bbs)::NUMERIC,
        ultimo_consumo = (SELECT MAX(criado_em) FROM logs_chatbot WHERE chatbot_id = p_chatbot_id),
        bloqueado = v_bloqueado,
        atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Regenerar estatísticas diárias
    DELETE FROM estatisticas_chatbot WHERE chatbot_id = p_chatbot_id;
    
    INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
    SELECT 
        p_chatbot_id,
        criado_em::DATE,
        COUNT(*),
        CEIL(SUM(GREATEST(0.1, tokens::NUMERIC / 100)))::INTEGER,
        COALESCE(SUM(tokens), 0)
    FROM logs_chatbot
    WHERE chatbot_id = p_chatbot_id
    GROUP BY criado_em::DATE
    ON CONFLICT (chatbot_id, data) DO UPDATE
    SET 
        mensagens_enviadas = EXCLUDED.mensagens_enviadas,
        bbs_consumidos = EXCLUDED.bbs_consumidos,
        tokens_usados = EXCLUDED.tokens_usados;
    
    RETURN jsonb_build_object(
        'sucesso', true,
        'mensagens', v_mensagens_count,
        'tokens_total', v_total_tokens,
        'bbs_consumidos', ROUND(v_total_bbs, 2),
        'saldo_inicial', v_saldo_inicial,
        'saldo_novo', v_novo_saldo,
        'bloqueado', v_bloqueado
    );
END;
$$;

-- 8. Criar RPC para backfill de todos os chatbots de um usuário
CREATE OR REPLACE FUNCTION public.backfill_user_chatbots(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_chatbot RECORD;
    v_results JSONB := '[]'::JSONB;
    v_result JSONB;
BEGIN
    FOR v_chatbot IN 
        SELECT id, nome FROM chatbots WHERE usuario_id = p_user_id
    LOOP
        v_result := backfill_chatbot_consumption(v_chatbot.id);
        v_results := v_results || jsonb_build_object(
            'chatbot_id', v_chatbot.id,
            'chatbot_nome', v_chatbot.nome,
            'resultado', v_result
        );
    END LOOP;
    
    RETURN jsonb_build_object(
        'sucesso', true,
        'chatbots_processados', jsonb_array_length(v_results),
        'resultados', v_results
    );
END;
$$;

-- 9. Atualizar função consumir_bbs para fracionário
CREATE OR REPLACE FUNCTION public.consumir_bbs(p_chatbot_id uuid, p_tokens_usados integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_chatbot RECORD;
    v_bbs_consumir NUMERIC(10,2);
    v_novo_saldo NUMERIC(10,2);
BEGIN
    SELECT * INTO v_chatbot FROM chatbots WHERE id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado', 'bloqueado', true);
    END IF;
    
    IF v_chatbot.bloqueado THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot bloqueado por falta de saldo', 'bloqueado', true);
    END IF;
    
    v_bbs_consumir := GREATEST(0.1, (p_tokens_usados::NUMERIC / 100));
    v_novo_saldo := COALESCE(v_chatbot.saldo_bbs, 0)::NUMERIC - v_bbs_consumir;
    
    IF v_novo_saldo < 0 THEN
        UPDATE chatbots SET bloqueado = true, atualizado_em = now() WHERE id = p_chatbot_id;
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Saldo insuficiente', 'bloqueado', true, 'saldo_atual', v_chatbot.saldo_bbs);
    END IF;
    
    UPDATE chatbots 
    SET saldo_bbs = FLOOR(v_novo_saldo)::INTEGER, 
        bbs_consumidos = COALESCE(bbs_consumidos, 0) + v_bbs_consumir,
        ultimo_consumo = now(),
        atualizado_em = now()
    WHERE id = p_chatbot_id;
    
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
$$;