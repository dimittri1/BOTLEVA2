-- Criação das tabelas para o sistema BotLeva (versão corrigida)

-- Enum para status
CREATE TYPE IF NOT EXISTS status_type AS ENUM ('active', 'inactive');

-- Tabela de perfis de usuário (adicionar colunas se não existir)
DO $$ 
BEGIN
    -- Criar tabela se não existir
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'profiles') THEN
        CREATE TABLE public.profiles (
          id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
          user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          role user_role NOT NULL DEFAULT 'normal_user',
          company TEXT,
          status status_type NOT NULL DEFAULT 'active',
          avatar_url TEXT,
          created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
          updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
        );
    ELSE
        -- Adicionar colunas que podem não existir
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'company') THEN
            ALTER TABLE public.profiles ADD COLUMN company TEXT;
        END IF;
        
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'status') THEN
            ALTER TABLE public.profiles ADD COLUMN status status_type NOT NULL DEFAULT 'active';
        END IF;
        
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'avatar_url') THEN
            ALTER TABLE public.profiles ADD COLUMN avatar_url TEXT;
        END IF;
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

-- Habilitar RLS em todas as tabelas
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;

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