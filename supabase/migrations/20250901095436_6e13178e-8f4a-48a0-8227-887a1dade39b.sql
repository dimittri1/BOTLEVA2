-- Create the custom database schema for BotLeva (handling existing elements)

-- Enable extensions if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Drop existing tables if they exist (to start fresh)
DROP TABLE IF EXISTS public.logs_chatbot CASCADE;
DROP TABLE IF EXISTS public.notificacoes CASCADE;
DROP TABLE IF EXISTS public.chatbots CASCADE;
DROP TABLE IF EXISTS public.categorias CASCADE;
DROP TABLE IF EXISTS public.usuarios CASCADE;

-- Drop existing types if they exist
DROP TYPE IF EXISTS user_type CASCADE;
DROP TYPE IF EXISTS log_origin CASCADE;

-- Create enum types
CREATE TYPE user_type AS ENUM ('admin', 'usuario');
CREATE TYPE log_origin AS ENUM ('app', 'iframe');

-- Create usuarios table
CREATE TABLE public.usuarios (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome text NOT NULL,
    email text UNIQUE NOT NULL,
    senha_hash text NOT NULL,
    tipo user_type NOT NULL DEFAULT 'usuario',
    empresa text,
    ativo boolean DEFAULT true,
    criado_em timestamptz DEFAULT now(),
    atualizado_em timestamptz DEFAULT now()
);

-- Create categorias table
CREATE TABLE public.categorias (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome text UNIQUE NOT NULL
);

-- Create chatbots table
CREATE TABLE public.chatbots (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome text NOT NULL,
    icone_url text,
    categoria_id uuid REFERENCES public.categorias(id),
    system_prompt text NOT NULL,
    url_base text,
    modos jsonb NOT NULL DEFAULT '{"inicio": true, "conversa": true, "ajuda": true}',
    estender_iframe boolean DEFAULT false,
    usuario_id uuid REFERENCES public.usuarios(id),
    criado_em timestamptz DEFAULT now(),
    atualizado_em timestamptz DEFAULT now()
);

-- Create logs_chatbot table
CREATE TABLE public.logs_chatbot (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    chatbot_id uuid REFERENCES public.chatbots(id),
    usuario_id uuid REFERENCES public.usuarios(id),
    mensagem text NOT NULL,
    origem log_origin NOT NULL,
    criado_em timestamptz DEFAULT now()
);

-- Create notificacoes table
CREATE TABLE public.notificacoes (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    titulo text NOT NULL,
    conteudo text NOT NULL,
    enviado_por uuid REFERENCES public.usuarios(id),
    enviado_para uuid[],
    criado_em timestamptz DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logs_chatbot ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificacoes ENABLE ROW LEVEL SECURITY;

-- Simple RLS policies that work without complex functions
-- Usuarios policies
CREATE POLICY "Public read access for usuarios" ON public.usuarios FOR SELECT USING (true);
CREATE POLICY "Public write access for usuarios" ON public.usuarios FOR ALL USING (true);

-- Categorias policies  
CREATE POLICY "Public access for categorias" ON public.categorias FOR ALL USING (true);

-- Chatbots policies
CREATE POLICY "Public access for chatbots" ON public.chatbots FOR ALL USING (true);

-- Logs policies
CREATE POLICY "Public access for logs" ON public.logs_chatbot FOR ALL USING (true);

-- Notifications policies
CREATE POLICY "Public access for notifications" ON public.notificacoes FOR ALL USING (true);

-- Create trigger function to update atualizado_em
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_usuarios_updated_at 
    BEFORE UPDATE ON public.usuarios 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_chatbots_updated_at 
    BEFORE UPDATE ON public.chatbots 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default categories
INSERT INTO public.categorias (nome) VALUES 
    ('Documentação'),
    ('Suporte'), 
    ('Vendas'),
    ('Marketing'),
    ('Geral');

-- Insert seed users with bcrypt hashed passwords
-- Password for both users is "1234d"
INSERT INTO public.usuarios (nome, email, senha_hash, tipo) VALUES 
    ('André Pitra', 'andepitra@gmail.com', crypt('1234d', gen_salt('bf')), 'admin'),
    ('Usuário Teste', 'dldimi64@gmail.com', crypt('1234d', gen_salt('bf')), 'usuario');