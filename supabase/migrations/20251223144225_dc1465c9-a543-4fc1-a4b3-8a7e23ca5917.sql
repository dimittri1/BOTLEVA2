-- =====================================================
-- MIGRAÇÃO PARTE 2: RPCs Seguras
-- =====================================================

-- 4. Criar RPC para buscar logs do chatbot (SECURITY DEFINER - bypassa RLS)
CREATE OR REPLACE FUNCTION public.get_chatbot_logs(
    p_chatbot_id UUID,
    p_user_id UUID,
    p_start_date TIMESTAMPTZ DEFAULT NULL,
    p_end_date TIMESTAMPTZ DEFAULT NULL,
    p_limit INTEGER DEFAULT 500
)
RETURNS TABLE (
    id UUID,
    mensagem TEXT,
    resposta TEXT,
    tokens INTEGER,
    bb_consumido NUMERIC,
    criado_em TIMESTAMPTZ,
    modo TEXT,
    origem TEXT,
    dominio TEXT,
    sessao_id TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_has_permission BOOLEAN := false;
    v_is_admin BOOLEAN := false;
BEGIN
    SELECT EXISTS(
        SELECT 1 FROM usuarios WHERE id = p_user_id AND tipo = 'admin'
    ) INTO v_is_admin;
    
    IF NOT v_is_admin THEN
        SELECT EXISTS(
            SELECT 1 FROM chatbot_permissoes cp
            WHERE cp.chatbot_id = p_chatbot_id 
            AND cp.usuario_id = p_user_id
            AND cp.pode_ver_logs = true
        ) INTO v_has_permission;
        
        IF NOT v_has_permission THEN
            SELECT EXISTS(
                SELECT 1 FROM chatbots c 
                WHERE c.id = p_chatbot_id AND c.usuario_id = p_user_id
            ) INTO v_has_permission;
        END IF;
    ELSE
        v_has_permission := true;
    END IF;
    
    IF NOT v_has_permission THEN
        RETURN;
    END IF;
    
    RETURN QUERY
    SELECT 
        l.id,
        l.mensagem,
        l.resposta,
        l.tokens,
        COALESCE(l.bb_consumido, GREATEST(0.1, l.tokens::NUMERIC / 100)) as bb_consumido,
        l.criado_em,
        l.modo,
        l.origem::TEXT,
        l.dominio,
        l.sessao_id
    FROM logs_chatbot l
    WHERE l.chatbot_id = p_chatbot_id
    AND (p_start_date IS NULL OR l.criado_em >= p_start_date)
    AND (p_end_date IS NULL OR l.criado_em <= p_end_date)
    ORDER BY l.criado_em DESC
    LIMIT p_limit;
END;
$$;

-- 5. Criar RPC para buscar estatísticas do chatbot
CREATE OR REPLACE FUNCTION public.get_chatbot_statistics(
    p_chatbot_id UUID,
    p_user_id UUID,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS TABLE (
    total_mensagens BIGINT,
    total_tokens BIGINT,
    total_bbs_consumidos NUMERIC,
    ultima_interacao TIMESTAMPTZ,
    saldo_atual INTEGER,
    bbs_consumidos_total NUMERIC,
    pacote_nome TEXT,
    pacote_tipo TEXT,
    pacote_bbs_incluidos INTEGER,
    bloqueado BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_has_permission BOOLEAN := false;
    v_is_admin BOOLEAN := false;
BEGIN
    SELECT EXISTS(
        SELECT 1 FROM usuarios WHERE id = p_user_id AND tipo = 'admin'
    ) INTO v_is_admin;
    
    IF NOT v_is_admin THEN
        SELECT EXISTS(
            SELECT 1 FROM chatbot_permissoes cp
            WHERE cp.chatbot_id = p_chatbot_id 
            AND cp.usuario_id = p_user_id
        ) OR EXISTS(
            SELECT 1 FROM chatbots c 
            WHERE c.id = p_chatbot_id AND c.usuario_id = p_user_id
        ) INTO v_has_permission;
    ELSE
        v_has_permission := true;
    END IF;
    
    IF NOT v_has_permission THEN
        RETURN;
    END IF;
    
    RETURN QUERY
    SELECT 
        COUNT(l.id)::BIGINT as total_mensagens,
        COALESCE(SUM(l.tokens), 0)::BIGINT as total_tokens,
        COALESCE(SUM(COALESCE(l.bb_consumido, GREATEST(0.1, l.tokens::NUMERIC / 100))), 0)::NUMERIC as total_bbs_consumidos,
        MAX(l.criado_em) as ultima_interacao,
        c.saldo_bbs::INTEGER as saldo_atual,
        COALESCE(c.bbs_consumidos, 0)::NUMERIC as bbs_consumidos_total,
        COALESCE(p.nome, 'Starter') as pacote_nome,
        COALESCE(p.tipo::TEXT, 'starter') as pacote_tipo,
        COALESCE(p.bbs_incluidos, 5000) as pacote_bbs_incluidos,
        COALESCE(c.bloqueado, false) as bloqueado
    FROM chatbots c
    LEFT JOIN pacotes p ON c.pacote_id = p.id
    LEFT JOIN logs_chatbot l ON l.chatbot_id = c.id
        AND (p_start_date IS NULL OR l.criado_em::DATE >= p_start_date)
        AND (p_end_date IS NULL OR l.criado_em::DATE <= p_end_date)
    WHERE c.id = p_chatbot_id
    GROUP BY c.id, c.saldo_bbs, c.bbs_consumidos, c.bloqueado, p.nome, p.tipo, p.bbs_incluidos;
END;
$$;

-- 6. Criar RPC para estatísticas diárias
CREATE OR REPLACE FUNCTION public.get_chatbot_daily_stats(
    p_chatbot_id UUID,
    p_user_id UUID,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL
)
RETURNS TABLE (
    data DATE,
    mensagens BIGINT,
    bbs NUMERIC,
    tokens BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_has_permission BOOLEAN := false;
    v_is_admin BOOLEAN := false;
BEGIN
    SELECT EXISTS(
        SELECT 1 FROM usuarios WHERE id = p_user_id AND tipo = 'admin'
    ) INTO v_is_admin;
    
    IF NOT v_is_admin THEN
        SELECT EXISTS(
            SELECT 1 FROM chatbot_permissoes cp
            WHERE cp.chatbot_id = p_chatbot_id 
            AND cp.usuario_id = p_user_id
        ) OR EXISTS(
            SELECT 1 FROM chatbots c 
            WHERE c.id = p_chatbot_id AND c.usuario_id = p_user_id
        ) INTO v_has_permission;
    ELSE
        v_has_permission := true;
    END IF;
    
    IF NOT v_has_permission THEN
        RETURN;
    END IF;
    
    RETURN QUERY
    SELECT 
        l.criado_em::DATE as data,
        COUNT(*)::BIGINT as mensagens,
        COALESCE(SUM(COALESCE(l.bb_consumido, GREATEST(0.1, l.tokens::NUMERIC / 100))), 0)::NUMERIC as bbs,
        COALESCE(SUM(l.tokens), 0)::BIGINT as tokens
    FROM logs_chatbot l
    WHERE l.chatbot_id = p_chatbot_id
    AND (p_start_date IS NULL OR l.criado_em::DATE >= p_start_date)
    AND (p_end_date IS NULL OR l.criado_em::DATE <= p_end_date)
    GROUP BY l.criado_em::DATE
    ORDER BY l.criado_em::DATE DESC;
END;
$$;