
-- 2. RECALCULAR bbs_consumidos e saldo_bbs EM TODOS OS CHATBOTS
-- Usando subquery para contornar limitação de JOIN em UPDATE
UPDATE chatbots
SET 
  bbs_consumidos = subq.total_consumido,
  saldo_bbs = GREATEST(0, subq.pacote_bbs - CEIL(subq.total_consumido)::INTEGER),
  bloqueado = (subq.pacote_bbs - CEIL(subq.total_consumido)::INTEGER) <= 0,
  atualizado_em = now()
FROM (
  SELECT 
    c.id as chatbot_id,
    COALESCE(SUM(l.bb_consumido), 0) as total_consumido,
    COALESCE(p.bbs_incluidos, 5000) as pacote_bbs
  FROM chatbots c
  LEFT JOIN logs_chatbot l ON l.chatbot_id = c.id
  LEFT JOIN pacotes p ON c.pacote_id = p.id
  GROUP BY c.id, p.bbs_incluidos
) subq
WHERE chatbots.id = subq.chatbot_id;

-- 3. ATUALIZAR ESTATÍSTICAS DIÁRIAS
DELETE FROM estatisticas_chatbot;

INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
SELECT 
  chatbot_id,
  criado_em::DATE,
  COUNT(*),
  CEIL(SUM(COALESCE(bb_consumido, GREATEST(0.1, tokens::NUMERIC / 100))))::INTEGER,
  COALESCE(SUM(tokens), 0)::INTEGER
FROM logs_chatbot
WHERE chatbot_id IS NOT NULL
GROUP BY chatbot_id, criado_em::DATE
ON CONFLICT (chatbot_id, data) DO UPDATE
SET 
  mensagens_enviadas = EXCLUDED.mensagens_enviadas,
  bbs_consumidos = EXCLUDED.bbs_consumidos,
  tokens_usados = EXCLUDED.tokens_usados;
