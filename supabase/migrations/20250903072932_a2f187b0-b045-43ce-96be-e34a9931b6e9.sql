-- Criar tabela para solicitações de chatbots
CREATE TABLE public.solicitacoes_chatbot (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  nome_chatbot text NOT NULL,
  descricao_funcional text NOT NULL,
  area_atuacao text NOT NULL,
  estilo_visual text,
  preferencias_comportamento text,
  preferencias_integracao text,
  status text NOT NULL DEFAULT 'pendente',
  criado_em timestamp with time zone NOT NULL DEFAULT now(),
  atualizado_em timestamp with time zone NOT NULL DEFAULT now(),
  respondido_por uuid REFERENCES public.usuarios(id),
  observacoes_admin text
);

-- Habilitar RLS
ALTER TABLE public.solicitacoes_chatbot ENABLE ROW LEVEL SECURITY;

-- Política para usuários verem apenas suas próprias solicitações
CREATE POLICY "Usuários podem ver suas próprias solicitações" 
ON public.solicitacoes_chatbot 
FOR SELECT 
USING (usuario_id IN (SELECT id FROM public.usuarios WHERE id = usuario_id));

-- Política para usuários criarem suas próprias solicitações
CREATE POLICY "Usuários podem criar suas próprias solicitações" 
ON public.solicitacoes_chatbot 
FOR INSERT 
WITH CHECK (usuario_id IN (SELECT id FROM public.usuarios WHERE id = usuario_id));

-- Política para administradores verem todas as solicitações
CREATE POLICY "Administradores podem ver todas as solicitações" 
ON public.solicitacoes_chatbot 
FOR ALL 
USING (EXISTS (SELECT 1 FROM public.usuarios WHERE id = usuario_id AND tipo = 'admin'));

-- Trigger para atualizar timestamp
CREATE TRIGGER update_solicitacoes_chatbot_updated_at
BEFORE UPDATE ON public.solicitacoes_chatbot
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();