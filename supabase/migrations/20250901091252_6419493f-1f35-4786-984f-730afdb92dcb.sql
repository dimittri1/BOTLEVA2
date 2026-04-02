-- Criação das tabelas para o sistema BotLeva (versão simplificada)

-- Enum para status
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_type') THEN
        CREATE TYPE status_type AS ENUM ('active', 'inactive');
    END IF;
END $$;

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
  
  status status_type NOT NULL DEFAULT 'active',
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

-- Inserir categorias padrão se não existirem
INSERT INTO public.categories (name, description) 
SELECT 'Atendimento', 'Chatbots para atendimento ao cliente'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Atendimento');

INSERT INTO public.categories (name, description) 
SELECT 'Vendas', 'Chatbots focados em vendas e conversão'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Vendas');

INSERT INTO public.categories (name, description) 
SELECT 'Suporte', 'Chatbots para suporte técnico'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Suporte');

INSERT INTO public.categories (name, description) 
SELECT 'Educacional', 'Chatbots para educação e treinamento'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Educacional');

INSERT INTO public.categories (name, description) 
SELECT 'Geral', 'Chatbots de uso geral'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE name = 'Geral');