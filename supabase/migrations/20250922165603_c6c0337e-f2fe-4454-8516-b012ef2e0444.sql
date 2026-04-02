-- Melhorar a tabela de logs para tracking real de domínios e origem
ALTER TABLE logs_chatbot 
ADD COLUMN IF NOT EXISTS dominio TEXT,
ADD COLUMN IF NOT EXISTS url_pagina TEXT,
ADD COLUMN IF NOT EXISTS user_agent TEXT,
ADD COLUMN IF NOT EXISTS ip_address TEXT,
ADD COLUMN IF NOT EXISTS sessao_id TEXT;

-- Adicionar índices para melhor performance
CREATE INDEX IF NOT EXISTS idx_logs_chatbot_dominio ON logs_chatbot(dominio);
CREATE INDEX IF NOT EXISTS idx_logs_chatbot_sessao ON logs_chatbot(sessao_id);
CREATE INDEX IF NOT EXISTS idx_logs_chatbot_data ON logs_chatbot(criado_em);

-- Função para calcular custo em Kz (assumindo 1 token = 0.00001 USD e 1 USD = 825 Kz)
CREATE OR REPLACE FUNCTION calcular_custo_kz(tokens INTEGER)
RETURNS DECIMAL(10,4) AS $$
BEGIN
    RETURN (tokens * 0.00001 * 825)::DECIMAL(10,4);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Função para obter estatísticas de domínios
CREATE OR REPLACE FUNCTION get_domain_stats(chatbot_uuid UUID)
RETURNS TABLE(
    dominio TEXT,
    total_interacoes BIGINT,
    ultimo_uso TIMESTAMP WITH TIME ZONE,
    latencia_media NUMERIC,
    total_tokens BIGINT,
    usuarios_unicos BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(l.dominio, 'app-interno') as dominio,
        COUNT(*) as total_interacoes,
        MAX(l.criado_em) as ultimo_uso,
        ROUND(AVG(l.latencia_ms), 2) as latencia_media,
        SUM(COALESCE(l.tokens, 0)) as total_tokens,
        COUNT(DISTINCT l.usuario_id) as usuarios_unicos
    FROM logs_chatbot l
    WHERE l.chatbot_id = chatbot_uuid
    GROUP BY COALESCE(l.dominio, 'app-interno')
    ORDER BY total_interacoes DESC;
END;
$$ LANGUAGE plpgsql STABLE;