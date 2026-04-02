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

-- Políticas RLS para chatbot_permissoes
CREATE POLICY "Admin can manage all permissions" ON public.chatbot_permissoes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.usuarios 
      WHERE id = get_current_user_id() AND tipo = 'admin'
    )
  );

CREATE POLICY "Users can view their own permissions" ON public.chatbot_permissoes
  FOR SELECT USING (usuario_id = get_current_user_id());

-- Atualizar políticas RLS para chatbots
DROP POLICY IF EXISTS "Public access for chatbots" ON public.chatbots;

CREATE POLICY "Admin can manage all chatbots" ON public.chatbots
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.usuarios 
      WHERE id = get_current_user_id() AND tipo = 'admin'
    )
  );

CREATE POLICY "Users can view assigned chatbots" ON public.chatbots
  FOR SELECT USING (
    usuario_id = get_current_user_id() OR
    EXISTS (
      SELECT 1 FROM public.chatbot_permissoes 
      WHERE chatbot_id = chatbots.id AND usuario_id = get_current_user_id()
    )
  );

CREATE POLICY "Users can update chatbots with permission" ON public.chatbots
  FOR UPDATE USING (
    usuario_id = get_current_user_id() OR
    EXISTS (
      SELECT 1 FROM public.chatbot_permissoes 
      WHERE chatbot_id = chatbots.id AND usuario_id = get_current_user_id() AND pode_editar = true
    )
  );

-- Atualizar políticas RLS para logs
DROP POLICY IF EXISTS "Public access for logs" ON public.logs_chatbot;

CREATE POLICY "Admin can view all logs" ON public.logs_chatbot
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.usuarios 
      WHERE id = get_current_user_id() AND tipo = 'admin'
    )
  );

CREATE POLICY "Users can view logs of accessible chatbots" ON public.logs_chatbot
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.chatbots c
      LEFT JOIN public.chatbot_permissoes cp ON c.id = cp.chatbot_id
      WHERE c.id = logs_chatbot.chatbot_id AND (
        c.usuario_id = get_current_user_id() OR
        (cp.usuario_id = get_current_user_id() AND cp.pode_ver_logs = true)
      )
    )
  );

CREATE POLICY "Users can insert logs for accessible chatbots" ON public.logs_chatbot
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chatbots c
      WHERE c.id = logs_chatbot.chatbot_id AND (
        c.usuario_id = get_current_user_id() OR
        EXISTS (
          SELECT 1 FROM public.chatbot_permissoes cp 
          WHERE cp.chatbot_id = c.id AND cp.usuario_id = get_current_user_id()
        )
      )
    )
  );

-- Inserir categorias padrão
INSERT INTO public.categorias (nome) VALUES 
  ('Atendimento'),
  ('Vendas'),
  ('Suporte Técnico'),
  ('Recursos Humanos'),
  ('Marketing'),
  ('Geral')
ON CONFLICT (nome) DO NOTHING;