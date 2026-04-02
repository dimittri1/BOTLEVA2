-- ========================================
-- Correção Crítica: Restaurar Acesso Público aos Chatbots para Iframes
-- ========================================
-- 
-- PROBLEMA IDENTIFICADO:
-- As novas políticas RLS bloquearam o acesso público à tabela 'chatbots',
-- quebrando todos os códigos de incorporação (embed/iframe) externos.
-- 
-- A tabela 'chatbots' não possui coluna 'ativo', portanto todos os chatbots
-- existentes devem estar acessíveis publicamente para funcionamento correto
-- dos iframes incorporados em sites externos.
--
-- SOLUÇÃO:
-- Permitir leitura pública de chatbots para acesso sem autenticação.
-- Isso é seguro porque os chatbots são projetados para serem públicos.
--
-- ========================================

-- Permitir leitura pública de todos os chatbots
CREATE POLICY "public_read_chatbots_for_embed"
ON public.chatbots
FOR SELECT
TO public
USING (true);

-- Comentário explicativo
COMMENT ON POLICY "public_read_chatbots_for_embed" ON public.chatbots IS 
'Permite acesso público (sem autenticação) aos chatbots para suportar códigos de 
incorporação (iframe/embed) em sites externos. Os chatbots são projetados para serem 
públicos e esta política é necessária para manter a funcionalidade de embedding que 
existia antes das mudanças de RLS.';

-- ========================================
-- Garantir que logs possam ser criados sem autenticação
-- ========================================

-- Verificar se já existe política de insert público para logs_chatbot
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'logs_chatbot' 
    AND policyname = 'public_insert_logs_chatbot'
  ) THEN
    EXECUTE 'CREATE POLICY "public_insert_logs_chatbot" ON public.logs_chatbot FOR INSERT TO public WITH CHECK (true)';
    COMMENT ON POLICY "public_insert_logs_chatbot" ON public.logs_chatbot IS 
    'Permite inserção pública de logs para registrar conversas de iframes externos sem autenticação.';
  END IF;
END $$;

-- Verificar se já existe política de insert público para logs_n8n
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'logs_n8n' 
    AND policyname = 'public_insert_logs_n8n'
  ) THEN
    EXECUTE 'CREATE POLICY "public_insert_logs_n8n" ON public.logs_n8n FOR INSERT TO public WITH CHECK (true)';
    COMMENT ON POLICY "public_insert_logs_n8n" ON public.logs_n8n IS 
    'Permite inserção pública de logs n8n para registrar interações de iframes externos sem autenticação.';
  END IF;
END $$;