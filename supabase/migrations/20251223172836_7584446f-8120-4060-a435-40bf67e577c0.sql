
-- 1. ATUALIZAR LOGS COM bb_consumido = 0 PARA CALCULAR O CONSUMO REAL
-- Fórmula: max(0.1, tokens / 100) - mínimo 0.1 BB por mensagem
UPDATE logs_chatbot
SET bb_consumido = GREATEST(0.1, COALESCE(tokens, 0)::NUMERIC / 100)
WHERE (bb_consumido IS NULL OR bb_consumido = 0)
AND tokens > 0;
