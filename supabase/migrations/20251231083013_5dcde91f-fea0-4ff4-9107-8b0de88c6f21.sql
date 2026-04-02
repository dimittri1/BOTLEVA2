
-- Recalcular bb_consumido nos logs históricos usando custo_por_bb do plano
UPDATE logs_chatbot l
SET bb_consumido = GREATEST(
    p.custo_por_bb,
    p.custo_por_bb * l.tokens::NUMERIC / 100.0
)
FROM chatbots c
JOIN pacotes p ON c.pacote_id = p.id
WHERE l.chatbot_id = c.id
AND l.tokens > 0;

-- Recalcular bbs_consumidos total de cada chatbot baseado nos logs corrigidos
UPDATE chatbots c
SET bbs_consumidos = COALESCE((
    SELECT SUM(l.bb_consumido)
    FROM logs_chatbot l
    WHERE l.chatbot_id = c.id
), 0);

-- Recalcular saldo_bbs = bbs_plano + recargas - bbs_consumidos
UPDATE chatbots c
SET saldo_bbs = COALESCE(p.bbs_incluidos, 5000) 
    + COALESCE((
        SELECT SUM(hr.bbs_adicionados) 
        FROM historico_recargas hr 
        WHERE hr.chatbot_id = c.id
    ), 0) 
    - COALESCE(c.bbs_consumidos, 0),
    bloqueado = CASE 
        WHEN (COALESCE(p.bbs_incluidos, 5000) 
            + COALESCE((
                SELECT SUM(hr.bbs_adicionados) 
                FROM historico_recargas hr 
                WHERE hr.chatbot_id = c.id
            ), 0) 
            - COALESCE(c.bbs_consumidos, 0)) <= 0 
        THEN true 
        ELSE false 
    END
FROM pacotes p
WHERE c.pacote_id = p.id;

-- Recalcular estatísticas diárias com valores corrigidos
DELETE FROM estatisticas_chatbot;

INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
SELECT 
    l.chatbot_id,
    l.criado_em::DATE,
    COUNT(*),
    SUM(l.bb_consumido),
    SUM(l.tokens)
FROM logs_chatbot l
WHERE l.tokens > 0
GROUP BY l.chatbot_id, l.criado_em::DATE
ON CONFLICT (chatbot_id, data) DO UPDATE
SET 
    mensagens_enviadas = EXCLUDED.mensagens_enviadas,
    bbs_consumidos = EXCLUDED.bbs_consumidos,
    tokens_usados = EXCLUDED.tokens_usados;
