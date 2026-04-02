-- =====================================================
-- MIGRAÇÃO PARTE 1: Colunas e Constraint
-- =====================================================

-- 1. Adicionar coluna bb_consumido em logs_chatbot para registrar consumo por mensagem
ALTER TABLE public.logs_chatbot 
ADD COLUMN IF NOT EXISTS bb_consumido NUMERIC(10,2) DEFAULT 0;

-- 2. Converter bbs_consumidos para NUMERIC no chatbots (para fracionário)
ALTER TABLE public.chatbots 
ALTER COLUMN bbs_consumidos TYPE NUMERIC(10,2) USING bbs_consumidos::NUMERIC(10,2);

-- 3. Adicionar constraint UNIQUE para estatisticas_chatbot (chatbot_id, data)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'estatisticas_chatbot_chatbot_id_data_key'
    ) THEN
        ALTER TABLE public.estatisticas_chatbot 
        ADD CONSTRAINT estatisticas_chatbot_chatbot_id_data_key UNIQUE (chatbot_id, data);
    END IF;
EXCEPTION WHEN others THEN
    NULL;
END $$;