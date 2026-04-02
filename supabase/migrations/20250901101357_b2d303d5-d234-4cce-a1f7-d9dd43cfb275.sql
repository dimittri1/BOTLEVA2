-- Remover políticas existentes e recriar
DROP POLICY IF EXISTS "Admin can manage all permissions" ON public.chatbot_permissoes;
DROP POLICY IF EXISTS "Users can view their own permissions" ON public.chatbot_permissoes;

-- Atualizar tabela chatbots com novos campos
ALTER TABLE public.chatbots ADD COLUMN IF NOT EXISTS iframe_config jsonb DEFAULT '{"allowedModes": ["conversa"], "defaultMode": "conversa", "extendEnabled": false}'::jsonb;
ALTER TABLE public.chatbots ADD COLUMN IF NOT EXISTS response_format jsonb DEFAULT '{"markdown": true, "links": true}'::jsonb;
ALTER TABLE public.chatbots ADD COLUMN IF NOT EXISTS temperatura numeric DEFAULT 0.7;

-- Criar tabela de permissões
CREATE TABLE IF NOT EXISTS public.chatbot_permissoes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chatbot_id uuid NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  pode_editar boolean DEFAULT false,
  pode_personalizar boolean DEFAULT false,
  pode_ver_logs boolean DEFAULT false,
  pode_copiar_embed boolean DEFAULT true,
  pode_mudar_modos boolean DEFAULT false,
  pode_mudar_temperatura boolean DEFAULT false,
  criado_em timestamp with time zone DEFAULT now(),
  UNIQUE(chatbot_id, usuario_id)
);

-- Atualizar tabela logs_chatbot com novos campos
ALTER TABLE public.logs_chatbot ADD COLUMN IF NOT EXISTS resposta text;
ALTER TABLE public.logs_chatbot ADD COLUMN IF NOT EXISTS tokens integer DEFAULT 0;
ALTER TABLE public.logs_chatbot ADD COLUMN IF NOT EXISTS latencia_ms integer DEFAULT 0;
ALTER TABLE public.logs_chatbot ADD COLUMN IF NOT EXISTS modo text DEFAULT 'conversa';

-- Enable RLS em chatbot_permissoes
ALTER TABLE public.chatbot_permissoes ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para chatbot_permissoes (usando função security definer)
CREATE POLICY "Admin permissions access" ON public.chatbot_permissoes
  FOR ALL USING (get_current_user_type() = 'admin');

CREATE POLICY "User can view own permissions" ON public.chatbot_permissoes
  FOR SELECT USING (usuario_id = get_current_user_id());

-- Inserir categorias padrão
INSERT INTO public.categorias (nome) VALUES 
  ('Atendimento'),
  ('Vendas'),
  ('Suporte Técnico'),
  ('Recursos Humanos'),
  ('Marketing'),
  ('Geral')
ON CONFLICT (nome) DO NOTHING;