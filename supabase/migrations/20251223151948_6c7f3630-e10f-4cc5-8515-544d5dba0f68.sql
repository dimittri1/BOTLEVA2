-- Adicionar coluna tipo_solicitacao e campos adicionais
ALTER TABLE public.solicitacoes_chatbot 
ADD COLUMN IF NOT EXISTS tipo_solicitacao TEXT NOT NULL DEFAULT 'novo_chatbot',
ADD COLUMN IF NOT EXISTS chatbot_id UUID REFERENCES chatbots(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS urgencia TEXT DEFAULT 'normal',
ADD COLUMN IF NOT EXISTS descricao_erro TEXT;

-- Adicionar constraint para tipos válidos
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_chatbot_tipo_check'
  ) THEN
    ALTER TABLE public.solicitacoes_chatbot 
    ADD CONSTRAINT solicitacoes_chatbot_tipo_check 
    CHECK (tipo_solicitacao IN ('novo_chatbot', 'editar_chatbot', 'reportar_erro', 'recarga', 'outro'));
  END IF;
END $$;

-- Adicionar constraint para status válidos
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_chatbot_status_check'
  ) THEN
    ALTER TABLE public.solicitacoes_chatbot 
    ADD CONSTRAINT solicitacoes_chatbot_status_check 
    CHECK (status IN ('pendente', 'em_analise', 'aprovado', 'rejeitado', 'concluido'));
  END IF;
END $$;

-- Adicionar constraint para urgência válida
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_chatbot_urgencia_check'
  ) THEN
    ALTER TABLE public.solicitacoes_chatbot 
    ADD CONSTRAINT solicitacoes_chatbot_urgencia_check 
    CHECK (urgencia IN ('baixa', 'normal', 'alta'));
  END IF;
END $$;

-- Atualizar RLS para admin ver e gerenciar todas as solicitações
DROP POLICY IF EXISTS "Administradores podem ver todas as solicitações" ON public.solicitacoes_chatbot;

CREATE POLICY "Administradores podem gerenciar todas as solicitações"
ON public.solicitacoes_chatbot
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id', true))::uuid 
    AND tipo = 'admin'
  )
);

-- Usuários podem ver suas próprias solicitações
DROP POLICY IF EXISTS "Usuários podem ver suas próprias solicitações" ON public.solicitacoes_chatbot;

CREATE POLICY "Usuários podem ver próprias solicitações"
ON public.solicitacoes_chatbot
FOR SELECT
USING (usuario_id = (current_setting('app.current_user_id', true))::uuid);

-- Usuários podem criar suas próprias solicitações
DROP POLICY IF EXISTS "Usuários podem criar suas próprias solicitações" ON public.solicitacoes_chatbot;

CREATE POLICY "Usuários podem criar próprias solicitações"
ON public.solicitacoes_chatbot
FOR INSERT
WITH CHECK (usuario_id = (current_setting('app.current_user_id', true))::uuid);