-- Corrigir a função get_chatbot_logs com referências de coluna explícitas
CREATE OR REPLACE FUNCTION public.get_chatbot_logs(
    p_chatbot_id uuid, 
    p_user_id uuid, 
    p_start_date timestamp with time zone DEFAULT NULL,
    p_end_date timestamp with time zone DEFAULT NULL,
    p_limit integer DEFAULT 500
)
RETURNS TABLE(
    id uuid,
    mensagem text,
    resposta text,
    tokens integer,
    bb_consumido numeric,
    criado_em timestamp with time zone,
    modo text,
    origem text,
    dominio text,
    sessao_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_has_permission BOOLEAN := false;
    v_is_admin BOOLEAN := false;
BEGIN
    -- Verificar se é admin
    SELECT EXISTS(
        SELECT 1 FROM usuarios WHERE usuarios.id = p_user_id AND usuarios.tipo = 'admin'
    ) INTO v_is_admin;
    
    IF NOT v_is_admin THEN
        -- Verificar permissão de ver logs
        SELECT EXISTS(
            SELECT 1 FROM chatbot_permissoes cp
            WHERE cp.chatbot_id = p_chatbot_id 
            AND cp.usuario_id = p_user_id
            AND cp.pode_ver_logs = true
        ) INTO v_has_permission;
        
        -- Verificar se é dono do chatbot
        IF NOT v_has_permission THEN
            SELECT EXISTS(
                SELECT 1 FROM chatbots c 
                WHERE c.id = p_chatbot_id AND c.usuario_id = p_user_id
            ) INTO v_has_permission;
        END IF;
    ELSE
        v_has_permission := true;
    END IF;
    
    -- Se não tem permissão, retorna vazio
    IF NOT v_has_permission THEN
        RETURN;
    END IF;
    
    -- Retornar logs com referências explícitas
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