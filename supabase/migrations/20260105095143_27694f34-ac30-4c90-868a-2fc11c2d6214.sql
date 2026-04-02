-- Tabela para armazenar temas frequentes por chatbot
CREATE TABLE public.chatbot_temas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  tema TEXT NOT NULL,
  contagem INTEGER NOT NULL DEFAULT 1,
  ultima_ocorrencia TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(chatbot_id, tema)
);

-- Tabela para armazenar resumos mensais automáticos
CREATE TABLE public.chatbot_resumos_mensais (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  mes INTEGER NOT NULL CHECK (mes >= 1 AND mes <= 12),
  ano INTEGER NOT NULL CHECK (ano >= 2020),
  resumo TEXT NOT NULL,
  total_conversas INTEGER NOT NULL DEFAULT 0,
  total_mensagens INTEGER NOT NULL DEFAULT 0,
  total_bbs_consumidos NUMERIC(12,2) NOT NULL DEFAULT 0,
  temas_principais TEXT[] DEFAULT '{}',
  criado_em TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(chatbot_id, mes, ano)
);

-- Índices para performance
CREATE INDEX idx_chatbot_temas_chatbot ON public.chatbot_temas(chatbot_id);
CREATE INDEX idx_chatbot_temas_contagem ON public.chatbot_temas(chatbot_id, contagem DESC);
CREATE INDEX idx_chatbot_resumos_mensais_chatbot ON public.chatbot_resumos_mensais(chatbot_id);
CREATE INDEX idx_chatbot_resumos_mensais_periodo ON public.chatbot_resumos_mensais(chatbot_id, ano DESC, mes DESC);

-- RLS Policies para chatbot_temas
ALTER TABLE public.chatbot_temas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver temas dos seus chatbots"
ON public.chatbot_temas FOR SELECT
USING (
  chatbot_id IN (
    SELECT id FROM public.chatbots WHERE usuario_id = (current_setting('app.current_user_id', true))::uuid
  )
  OR
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes 
    WHERE chatbot_id = chatbot_temas.chatbot_id 
    AND usuario_id = (current_setting('app.current_user_id', true))::uuid
  )
  OR
  EXISTS (
    SELECT 1 FROM public.usuarios 
    WHERE id = (current_setting('app.current_user_id', true))::uuid 
    AND tipo = 'admin'
  )
);

CREATE POLICY "Sistema pode inserir/atualizar temas"
ON public.chatbot_temas FOR ALL
USING (true)
WITH CHECK (true);

-- RLS Policies para chatbot_resumos_mensais
ALTER TABLE public.chatbot_resumos_mensais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver resumos dos seus chatbots"
ON public.chatbot_resumos_mensais FOR SELECT
USING (
  chatbot_id IN (
    SELECT id FROM public.chatbots WHERE usuario_id = (current_setting('app.current_user_id', true))::uuid
  )
  OR
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes 
    WHERE chatbot_id = chatbot_resumos_mensais.chatbot_id 
    AND usuario_id = (current_setting('app.current_user_id', true))::uuid
  )
  OR
  EXISTS (
    SELECT 1 FROM public.usuarios 
    WHERE id = (current_setting('app.current_user_id', true))::uuid 
    AND tipo = 'admin'
  )
);

CREATE POLICY "Sistema pode inserir resumos"
ON public.chatbot_resumos_mensais FOR ALL
USING (true)
WITH CHECK (true);

-- Trigger para atualizar timestamp
CREATE TRIGGER update_chatbot_temas_updated_at
BEFORE UPDATE ON public.chatbot_temas
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();