-- Allow multiple monthly summaries per month (preserve history)
ALTER TABLE public.chatbot_resumos_mensais
  DROP CONSTRAINT IF EXISTS chatbot_resumos_mensais_chatbot_id_mes_ano_key;

-- Drop the unique index if it still exists (may be owned by the constraint)
DROP INDEX IF EXISTS public.chatbot_resumos_mensais_chatbot_id_mes_ano_key;

-- Add an index optimized for listing summaries by month and generation time
CREATE INDEX IF NOT EXISTS idx_chatbot_resumos_mensais_periodo_geracao
  ON public.chatbot_resumos_mensais (chatbot_id, ano DESC, mes DESC, criado_em DESC);
