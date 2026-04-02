-- Backfill bb_consumido for existing logs that have 0 or NULL
UPDATE logs_chatbot
SET bb_consumido = GREATEST(0.1, tokens::NUMERIC / 100)
WHERE (bb_consumido IS NULL OR bb_consumido = 0 OR bb_consumido < 0.1)
  AND tokens IS NOT NULL AND tokens > 0;