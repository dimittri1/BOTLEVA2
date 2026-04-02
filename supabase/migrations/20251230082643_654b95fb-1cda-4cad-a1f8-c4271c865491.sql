
-- 1. Alterar saldo_bbs para NUMERIC para suportar consumo fracionário real
ALTER TABLE public.chatbots 
ALTER COLUMN saldo_bbs TYPE NUMERIC(12,2) USING COALESCE(saldo_bbs, 0)::NUMERIC(12,2);

-- 2. Alterar bbs_consumidos para NUMERIC
ALTER TABLE public.chatbots 
ALTER COLUMN bbs_consumidos TYPE NUMERIC(12,2) USING COALESCE(bbs_consumidos, 0)::NUMERIC(12,2);

-- 3. Alterar histórico de recargas para NUMERIC
ALTER TABLE public.historico_recargas 
ALTER COLUMN saldo_anterior TYPE NUMERIC(12,2) USING saldo_anterior::NUMERIC(12,2);

ALTER TABLE public.historico_recargas 
ALTER COLUMN saldo_novo TYPE NUMERIC(12,2) USING saldo_novo::NUMERIC(12,2);

ALTER TABLE public.historico_recargas 
ALTER COLUMN bbs_adicionados TYPE NUMERIC(12,2) USING bbs_adicionados::NUMERIC(12,2);

-- 4. DROP e recriar consumir_bbs para consumo fracionário REAL
DROP FUNCTION IF EXISTS public.consumir_bbs(uuid, integer);

CREATE OR REPLACE FUNCTION public.consumir_bbs(p_chatbot_id uuid, p_tokens_usados integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_chatbot RECORD;
    v_bbs_consumir NUMERIC(12,2);
    v_novo_saldo NUMERIC(12,2);
BEGIN
    SELECT * INTO v_chatbot FROM chatbots WHERE id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado', 'bloqueado', true);
    END IF;
    
    IF v_chatbot.bloqueado THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot bloqueado por falta de saldo', 'bloqueado', true);
    END IF;
    
    -- Consumo fracionário REAL: mínimo 0.1 BB, proporcional aos tokens
    v_bbs_consumir := GREATEST(0.1, (p_tokens_usados::NUMERIC / 100.0));
    v_novo_saldo := COALESCE(v_chatbot.saldo_bbs, 0)::NUMERIC - v_bbs_consumir;
    
    IF v_novo_saldo < 0 THEN
        UPDATE chatbots SET bloqueado = true, atualizado_em = now() WHERE id = p_chatbot_id;
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Saldo insuficiente', 'bloqueado', true, 'saldo_atual', v_chatbot.saldo_bbs);
    END IF;
    
    -- Atualizar com valores DECIMAIS reais (não arredondados)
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
        'bloqueado', v_novo_saldo <= 0
    );
END;
$$;

-- 5. DROP e recriar get_chatbot_statistics com saldo NUMERIC
DROP FUNCTION IF EXISTS public.get_chatbot_statistics(uuid, uuid, date, date);

CREATE OR REPLACE FUNCTION public.get_chatbot_statistics(
    p_chatbot_id uuid, 
    p_user_id uuid, 
    p_start_date date DEFAULT NULL, 
    p_end_date date DEFAULT NULL
)
RETURNS TABLE(
    total_mensagens bigint, 
    total_tokens bigint, 
    total_bbs_consumidos numeric, 
    ultima_interacao timestamp with time zone, 
    saldo_atual numeric, 
    bbs_consumidos_total numeric, 
    pacote_nome text, 
    pacote_tipo text, 
    pacote_bbs_incluidos integer, 
    bloqueado boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
        COALESCE(c.saldo_bbs, 0)::NUMERIC as saldo_atual,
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

-- 6. DROP e recriar aplicar_recarga com NUMERIC
DROP FUNCTION IF EXISTS public.aplicar_recarga(text, uuid, uuid);

CREATE OR REPLACE FUNCTION public.aplicar_recarga(p_codigo text, p_chatbot_id uuid, p_usuario_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_codigo_record RECORD;
    v_saldo_anterior NUMERIC(12,2);
    v_saldo_novo NUMERIC(12,2);
BEGIN
    -- Verificar código
    SELECT cr.*, pr.bbs_incluidos 
    INTO v_codigo_record
    FROM codigos_recarga cr
    JOIN planos_recarga pr ON cr.plano_recarga_id = pr.id
    WHERE cr.codigo = p_codigo AND cr.usado = false;
    
    IF v_codigo_record IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Código inválido ou já utilizado');
    END IF;
    
    -- Obter saldo atual (NUMERIC)
    SELECT COALESCE(saldo_bbs, 0) INTO v_saldo_anterior FROM chatbots WHERE id = p_chatbot_id;
    v_saldo_novo := v_saldo_anterior + v_codigo_record.bbs;
    
    -- Atualizar código como usado
    UPDATE codigos_recarga 
    SET usado = true, usado_por = p_usuario_id, chatbot_id = p_chatbot_id, usado_em = now()
    WHERE id = v_codigo_record.id;
    
    -- Atualizar saldo do chatbot e desbloquear
    UPDATE chatbots 
    SET saldo_bbs = v_saldo_novo, bloqueado = false, atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Registrar histórico com valores NUMERIC
    INSERT INTO historico_recargas (chatbot_id, usuario_id, codigo_recarga_id, bbs_adicionados, saldo_anterior, saldo_novo, tipo)
    VALUES (p_chatbot_id, p_usuario_id, v_codigo_record.id, v_codigo_record.bbs, v_saldo_anterior, v_saldo_novo, 'recarga');
    
    RETURN jsonb_build_object(
        'sucesso', true, 
        'bbs_adicionados', v_codigo_record.bbs, 
        'saldo_novo', v_saldo_novo
    );
END;
$$;

-- 7. Política RLS para usuários verem histórico de recargas dos seus chatbots
DROP POLICY IF EXISTS "user_select_history_for_permitted_chatbots" ON public.historico_recargas;

CREATE POLICY "user_select_history_for_permitted_chatbots"
ON public.historico_recargas
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM chatbot_permissoes cp
        WHERE cp.chatbot_id = historico_recargas.chatbot_id
        AND cp.usuario_id = (current_setting('app.current_user_id', true))::uuid
    )
    OR
    EXISTS (
        SELECT 1 FROM chatbots c
        WHERE c.id = historico_recargas.chatbot_id
        AND c.usuario_id = (current_setting('app.current_user_id', true))::uuid
    )
);

-- 8. Habilitar realtime para solicitacoes_chatbot
ALTER TABLE public.solicitacoes_chatbot REPLICA IDENTITY FULL;

-- Adicionar à publicação realtime se não existir
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND tablename = 'solicitacoes_chatbot'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.solicitacoes_chatbot;
    END IF;
END $$;

-- 9. Garantir que categorias admin sejam visíveis para todos
DROP POLICY IF EXISTS "user_view_admin_categories" ON public.categorias;

CREATE POLICY "user_view_admin_categories"
ON public.categorias
FOR SELECT
USING (
    usuario_id IS NULL 
    OR usuario_id = (current_setting('app.current_user_id', true))::uuid
    OR EXISTS (
        SELECT 1 FROM usuarios 
        WHERE id = (current_setting('app.current_user_id', true))::uuid 
        AND tipo = 'admin'
    )
);

-- 10. Recalcular consumo fracionário para TODOS os chatbots
UPDATE logs_chatbot
SET bb_consumido = GREATEST(0.1, tokens::NUMERIC / 100.0)
WHERE tokens > 0 AND (bb_consumido IS NULL OR bb_consumido = 0);

-- 11. Atualizar bbs_consumidos de todos os chatbots com base nos logs reais
UPDATE chatbots c
SET bbs_consumidos = COALESCE((
    SELECT SUM(COALESCE(l.bb_consumido, GREATEST(0.1, l.tokens::NUMERIC / 100.0)))
    FROM logs_chatbot l
    WHERE l.chatbot_id = c.id
), 0);

-- 12. Recalcular saldo_bbs = pacote.bbs_incluidos - bbs_consumidos + recargas
UPDATE chatbots c
SET saldo_bbs = (
    COALESCE((SELECT p.bbs_incluidos FROM pacotes p WHERE p.id = c.pacote_id), 5000)
    - COALESCE(c.bbs_consumidos, 0)
    + COALESCE((
        SELECT SUM(hr.bbs_adicionados) 
        FROM historico_recargas hr 
        WHERE hr.chatbot_id = c.id
    ), 0)
);

-- 13. Marcar bloqueado se saldo <= 0
UPDATE chatbots
SET bloqueado = (saldo_bbs <= 0)
WHERE saldo_bbs IS NOT NULL;
