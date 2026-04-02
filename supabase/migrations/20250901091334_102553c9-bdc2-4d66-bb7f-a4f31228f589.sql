-- Criação das tabelas do BotLeva (versão simplificada)

-- Tabela de categorias de chatbots
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de chatbots
CREATE TABLE IF NOT EXISTS public.chatbots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  icon_url TEXT,
  category_id UUID REFERENCES public.categories(id),
  system_prompt TEXT NOT NULL,
  knowledge_base_url TEXT,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  
  -- Modos configuráveis
  start_mode_enabled BOOLEAN DEFAULT true,
  start_mode_url TEXT,
  start_mode_text TEXT,
  
  conversation_mode_enabled BOOLEAN DEFAULT true,
  
  help_mode_enabled BOOLEAN DEFAULT true,
  help_mode_text TEXT,
  help_mode_url TEXT,
  
  iframe_expandable BOOLEAN DEFAULT false,
  
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de conversas
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  user_ip TEXT,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE,
  total_messages INTEGER DEFAULT 0
);

-- Tabela de mensagens
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de notificações
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  recipient_id UUID REFERENCES public.profiles(id), -- NULL para notificação para todos
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de logs de uso
CREATE TABLE IF NOT EXISTS public.usage_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  details JSONB,
  user_ip TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;

-- Políticas para categories
CREATE POLICY "view_categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "admin_manage_categories" ON public.categories FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Políticas para chatbots
CREATE POLICY "view_own_chatbots" ON public.chatbots FOR SELECT USING (
  user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "manage_own_chatbots" ON public.chatbots FOR ALL USING (
  user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Políticas para conversations (público para iframes)
CREATE POLICY "public_conversations" ON public.conversations FOR ALL USING (true);

-- Políticas para messages (público para iframes)
CREATE POLICY "public_messages" ON public.messages FOR ALL USING (true);

-- Políticas para notifications
CREATE POLICY "view_own_notifications" ON public.notifications FOR SELECT USING (
  recipient_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  OR recipient_id IS NULL
);

CREATE POLICY "admin_manage_notifications" ON public.notifications FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Políticas para usage_logs
CREATE POLICY "public_create_logs" ON public.usage_logs FOR INSERT WITH CHECK (true);
CREATE POLICY "view_own_logs" ON public.usage_logs FOR SELECT USING (
  chatbot_id IN (
    SELECT cb.id FROM public.chatbots cb
    JOIN public.profiles p ON cb.user_id = p.id
    WHERE p.user_id = auth.uid()
  )
  OR EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Inserir categorias padrão
INSERT INTO public.categories (name, description) 
VALUES 
  ('Atendimento', 'Chatbots para atendimento ao cliente'),
  ('Vendas', 'Chatbots focados em vendas e conversão'),
  ('Suporte', 'Chatbots para suporte técnico'),
  ('Educacional', 'Chatbots para educação e treinamento'),
  ('Geral', 'Chatbots de uso geral')
ON CONFLICT (name) DO NOTHING;