-- Create the custom database schema for BotLeva

-- Enable uuid extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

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

-- Function to get current user from session
CREATE OR REPLACE FUNCTION get_current_user_id() 
RETURNS uuid AS $$
BEGIN
    -- This will be set by the application when a user logs in
    RETURN current_setting('app.current_user_id', true)::uuid;
EXCEPTION
    WHEN others THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to get current user type
CREATE OR REPLACE FUNCTION get_current_user_type() 
RETURNS text AS $$
DECLARE
    user_type_val text;
BEGIN
    SELECT tipo INTO user_type_val
    FROM public.usuarios 
    WHERE id = get_current_user_id();
    
    RETURN user_type_val;
EXCEPTION
    WHEN others THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- RLS Policies for usuarios
CREATE POLICY "Users can view their own record or admin can view all" 
ON public.usuarios FOR SELECT 
USING (
    id = get_current_user_id() OR 
    get_current_user_type() = 'admin'
);

CREATE POLICY "Users can update their own record or admin can update all" 
ON public.usuarios FOR UPDATE 
USING (
    id = get_current_user_id() OR 
    get_current_user_type() = 'admin'
);

CREATE POLICY "Only admins can insert users" 
ON public.usuarios FOR INSERT 
WITH CHECK (get_current_user_type() = 'admin');

CREATE POLICY "Only admins can delete users" 
ON public.usuarios FOR DELETE 
USING (get_current_user_type() = 'admin');

-- RLS Policies for categorias
CREATE POLICY "Anyone can view categories" 
ON public.categorias FOR SELECT 
USING (true);

CREATE POLICY "Only admins can modify categories" 
ON public.categorias FOR ALL 
USING (get_current_user_type() = 'admin');

-- RLS Policies for chatbots
CREATE POLICY "Users can view their chatbots or admin can view all" 
ON public.chatbots FOR SELECT 
USING (
    usuario_id = get_current_user_id() OR 
    get_current_user_type() = 'admin'
);

CREATE POLICY "Users can update their chatbots or admin can update all" 
ON public.chatbots FOR UPDATE 
USING (
    usuario_id = get_current_user_id() OR 
    get_current_user_type() = 'admin'
);

CREATE POLICY "Only admins can insert chatbots" 
ON public.chatbots FOR INSERT 
WITH CHECK (get_current_user_type() = 'admin');

CREATE POLICY "Only admins can delete chatbots" 
ON public.chatbots FOR DELETE 
USING (get_current_user_type() = 'admin');

-- RLS Policies for logs_chatbot  
CREATE POLICY "Users can view logs of their chatbots or admin can view all"
ON public.logs_chatbot FOR SELECT
USING (
    usuario_id = get_current_user_id() OR
    get_current_user_type() = 'admin' OR
    chatbot_id IN (
        SELECT id FROM public.chatbots 
        WHERE usuario_id = get_current_user_id()
    )
);

CREATE POLICY "Anyone can insert logs" 
ON public.logs_chatbot FOR INSERT 
WITH CHECK (true);

-- RLS Policies for notificacoes
CREATE POLICY "Users can view notifications sent to them or admin can view all"
ON public.notificacoes FOR SELECT
USING (
    get_current_user_type() = 'admin' OR
    get_current_user_id() = ANY(enviado_para) OR
    enviado_para IS NULL
);

CREATE POLICY "Only admins can modify notifications" 
ON public.notificacoes FOR ALL 
USING (get_current_user_type() = 'admin');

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