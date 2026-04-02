-- Enum para tipos de pacote
CREATE TYPE public.tipo_pacote AS ENUM ('starter', 'business', 'enterprise');
CREATE TYPE public.tipo_recarga AS ENUM ('sos', 'basic', 'plus', 'max');

-- Tabela de pacotes
CREATE TABLE public.pacotes (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    nome TEXT NOT NULL,
    tipo tipo_pacote NOT NULL UNIQUE,
    bbs_incluidos INTEGER NOT NULL,
    preco_kz DECIMAL(10,2) NOT NULL,
    custo_por_bb DECIMAL(10,4) NOT NULL,
    ativo BOOLEAN DEFAULT true,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT now(),
    atualizado_em TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Tabela de planos de recarga
CREATE TABLE public.planos_recarga (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    nome TEXT NOT NULL,
    tipo tipo_recarga NOT NULL UNIQUE,
    bbs_incluidos INTEGER NOT NULL,
    preco_kz DECIMAL(10,2) NOT NULL,
    custo_por_bb DECIMAL(10,4) NOT NULL,
    ativo BOOLEAN DEFAULT true,
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Tabela de códigos de recarga
CREATE TABLE public.codigos_recarga (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    plano_recarga_id UUID NOT NULL REFERENCES public.planos_recarga(id) ON DELETE RESTRICT,
    bbs INTEGER NOT NULL,
    usado BOOLEAN DEFAULT false,
    usado_por UUID REFERENCES public.usuarios(id),
    chatbot_id UUID REFERENCES public.chatbots(id),
    criado_por UUID REFERENCES public.usuarios(id),
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT now(),
    usado_em TIMESTAMP WITH TIME ZONE
);

-- Tabela de histórico de recargas
CREATE TABLE public.historico_recargas (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
    codigo_recarga_id UUID REFERENCES public.codigos_recarga(id),
    bbs_adicionados INTEGER NOT NULL,
    saldo_anterior INTEGER NOT NULL,
    saldo_novo INTEGER NOT NULL,
    tipo TEXT NOT NULL, -- 'recarga' ou 'pacote_inicial'
    criado_em TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Adicionar colunas de BBs aos chatbots
ALTER TABLE public.chatbots 
ADD COLUMN IF NOT EXISTS pacote_id UUID REFERENCES public.pacotes(id),
ADD COLUMN IF NOT EXISTS saldo_bbs INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS bbs_consumidos INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS bloqueado BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS ultimo_consumo TIMESTAMP WITH TIME ZONE;

-- Tabela para estatísticas de consumo por chatbot
CREATE TABLE public.estatisticas_chatbot (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    chatbot_id UUID NOT NULL REFERENCES public.chatbots(id) ON DELETE CASCADE,
    data DATE NOT NULL,
    mensagens_enviadas INTEGER DEFAULT 0,
    bbs_consumidos INTEGER DEFAULT 0,
    tokens_usados INTEGER DEFAULT 0,
    UNIQUE(chatbot_id, data)
);

-- Inserir pacotes padrão
INSERT INTO public.pacotes (nome, tipo, bbs_incluidos, preco_kz, custo_por_bb) VALUES
('Starter', 'starter', 5000, 15000.00, 3.0),
('Business', 'business', 20000, 50000.00, 2.5),
('Enterprise', 'enterprise', 100000, 200000.00, 2.0);

-- Inserir planos de recarga padrão
INSERT INTO public.planos_recarga (nome, tipo, bbs_incluidos, preco_kz, custo_por_bb) VALUES
('SOS', 'sos', 2000, 7000.00, 3.5),
('Basic', 'basic', 10000, 30000.00, 3.0),
('Plus', 'plus', 50000, 125000.00, 2.5),
('Max', 'max', 100000, 200000.00, 2.0);

-- Enable RLS
ALTER TABLE public.pacotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planos_recarga ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codigos_recarga ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historico_recargas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estatisticas_chatbot ENABLE ROW LEVEL SECURITY;

-- Políticas para pacotes (leitura pública)
CREATE POLICY "Pacotes são públicos para leitura" ON public.pacotes FOR SELECT USING (true);
CREATE POLICY "Apenas admin gerencia pacotes" ON public.pacotes FOR ALL USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);

-- Políticas para planos de recarga (leitura pública)
CREATE POLICY "Planos recarga são públicos para leitura" ON public.planos_recarga FOR SELECT USING (true);
CREATE POLICY "Apenas admin gerencia planos recarga" ON public.planos_recarga FOR ALL USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);

-- Políticas para códigos de recarga
CREATE POLICY "Admin vê todos códigos" ON public.codigos_recarga FOR SELECT USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);
CREATE POLICY "Admin gerencia códigos" ON public.codigos_recarga FOR ALL USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);
CREATE POLICY "Usuário pode usar código" ON public.codigos_recarga FOR UPDATE USING (
    usado = false
) WITH CHECK (
    usado_por = (current_setting('app.current_user_id', true))::uuid
);

-- Políticas para histórico de recargas
CREATE POLICY "Admin vê todo histórico" ON public.historico_recargas FOR SELECT USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);
CREATE POLICY "Usuário vê próprio histórico" ON public.historico_recargas FOR SELECT USING (
    usuario_id = (current_setting('app.current_user_id', true))::uuid
);
CREATE POLICY "Inserir histórico próprio" ON public.historico_recargas FOR INSERT WITH CHECK (
    usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Políticas para estatísticas
CREATE POLICY "Admin vê todas estatísticas" ON public.estatisticas_chatbot FOR SELECT USING (
    EXISTS (SELECT 1 FROM usuarios WHERE id = (current_setting('app.current_user_id', true))::uuid AND tipo = 'admin')
);
CREATE POLICY "Usuário vê estatísticas permitidas" ON public.estatisticas_chatbot FOR SELECT USING (
    EXISTS (SELECT 1 FROM chatbot_permissoes WHERE chatbot_id = estatisticas_chatbot.chatbot_id 
            AND usuario_id = (current_setting('app.current_user_id', true))::uuid AND pode_ver_logs = true)
);
CREATE POLICY "Inserir estatísticas públicas" ON public.estatisticas_chatbot FOR INSERT WITH CHECK (true);
CREATE POLICY "Atualizar estatísticas públicas" ON public.estatisticas_chatbot FOR UPDATE USING (true);

-- Função para atribuir pacote Starter a chatbots sem pacote
CREATE OR REPLACE FUNCTION public.assign_starter_package()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    starter_id UUID;
    starter_bbs INTEGER;
BEGIN
    -- Se não tem pacote, atribui Starter
    IF NEW.pacote_id IS NULL THEN
        SELECT id, bbs_incluidos INTO starter_id, starter_bbs 
        FROM pacotes WHERE tipo = 'starter' LIMIT 1;
        
        IF starter_id IS NOT NULL THEN
            NEW.pacote_id := starter_id;
            NEW.saldo_bbs := starter_bbs;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;

-- Trigger para atribuir pacote automaticamente
CREATE TRIGGER assign_starter_on_insert
    BEFORE INSERT ON public.chatbots
    FOR EACH ROW
    EXECUTE FUNCTION public.assign_starter_package();

-- Função para gerar código de recarga único
CREATE OR REPLACE FUNCTION public.generate_recharge_code()
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    new_code TEXT;
    code_exists BOOLEAN;
BEGIN
    LOOP
        new_code := 'REC-' || upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 8));
        SELECT EXISTS(SELECT 1 FROM codigos_recarga WHERE codigo = new_code) INTO code_exists;
        EXIT WHEN NOT code_exists;
    END LOOP;
    RETURN new_code;
END;
$$;

-- Função para aplicar recarga
CREATE OR REPLACE FUNCTION public.aplicar_recarga(
    p_codigo TEXT,
    p_chatbot_id UUID,
    p_usuario_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_codigo_record RECORD;
    v_saldo_anterior INTEGER;
    v_saldo_novo INTEGER;
BEGIN
    -- Verificar código
    SELECT cr.*, pr.bbs_incluidos 
    INTO v_codigo_record
    FROM codigos_recarga cr
    JOIN planos_recarga pr ON cr.plano_recarga_id = pr.id
    WHERE cr.codigo = p_codigo AND cr.usado = false;
    
    IF v_codigo_record IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Código inválido ou já utilizado');
    END IF;
    
    -- Obter saldo atual
    SELECT saldo_bbs INTO v_saldo_anterior FROM chatbots WHERE id = p_chatbot_id;
    v_saldo_novo := v_saldo_anterior + v_codigo_record.bbs;
    
    -- Atualizar código como usado
    UPDATE codigos_recarga 
    SET usado = true, usado_por = p_usuario_id, chatbot_id = p_chatbot_id, usado_em = now()
    WHERE id = v_codigo_record.id;
    
    -- Atualizar saldo do chatbot e desbloquear se necessário
    UPDATE chatbots 
    SET saldo_bbs = v_saldo_novo, bloqueado = false, atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Registrar histórico
    INSERT INTO historico_recargas (chatbot_id, usuario_id, codigo_recarga_id, bbs_adicionados, saldo_anterior, saldo_novo, tipo)
    VALUES (p_chatbot_id, p_usuario_id, v_codigo_record.id, v_codigo_record.bbs, v_saldo_anterior, v_saldo_novo, 'recarga');
    
    RETURN jsonb_build_object(
        'sucesso', true, 
        'bbs_adicionados', v_codigo_record.bbs, 
        'saldo_novo', v_saldo_novo
    );
END;
$$;

-- Função para consumir BBs (chamada pela edge function)
CREATE OR REPLACE FUNCTION public.consumir_bbs(
    p_chatbot_id UUID,
    p_tokens_usados INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_chatbot RECORD;
    v_bbs_consumir INTEGER;
    v_novo_saldo INTEGER;
BEGIN
    -- Obter chatbot
    SELECT * INTO v_chatbot FROM chatbots WHERE id = p_chatbot_id;
    
    IF v_chatbot IS NULL THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot não encontrado', 'bloqueado', true);
    END IF;
    
    IF v_chatbot.bloqueado THEN
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Chatbot bloqueado por falta de saldo', 'bloqueado', true);
    END IF;
    
    -- Calcular BBs a consumir baseado em tokens (1 BB por 100 tokens, mínimo 1)
    v_bbs_consumir := GREATEST(1, CEIL(p_tokens_usados::DECIMAL / 100));
    v_novo_saldo := v_chatbot.saldo_bbs - v_bbs_consumir;
    
    -- Verificar se tem saldo
    IF v_novo_saldo < 0 THEN
        UPDATE chatbots SET bloqueado = true, atualizado_em = now() WHERE id = p_chatbot_id;
        RETURN jsonb_build_object('sucesso', false, 'erro', 'Saldo insuficiente', 'bloqueado', true);
    END IF;
    
    -- Consumir BBs
    UPDATE chatbots 
    SET saldo_bbs = v_novo_saldo, 
        bbs_consumidos = bbs_consumidos + v_bbs_consumir,
        ultimo_consumo = now(),
        atualizado_em = now()
    WHERE id = p_chatbot_id;
    
    -- Atualizar estatísticas do dia
    INSERT INTO estatisticas_chatbot (chatbot_id, data, mensagens_enviadas, bbs_consumidos, tokens_usados)
    VALUES (p_chatbot_id, CURRENT_DATE, 1, v_bbs_consumir, p_tokens_usados)
    ON CONFLICT (chatbot_id, data) DO UPDATE
    SET mensagens_enviadas = estatisticas_chatbot.mensagens_enviadas + 1,
        bbs_consumidos = estatisticas_chatbot.bbs_consumidos + EXCLUDED.bbs_consumidos,
        tokens_usados = estatisticas_chatbot.tokens_usados + EXCLUDED.tokens_usados;
    
    RETURN jsonb_build_object(
        'sucesso', true, 
        'bbs_consumidos', v_bbs_consumir, 
        'saldo_restante', v_novo_saldo,
        'bloqueado', v_novo_saldo <= 0
    );
END;
$$;

-- Atualizar chatbots existentes com pacote Starter
UPDATE public.chatbots 
SET pacote_id = (SELECT id FROM pacotes WHERE tipo = 'starter'),
    saldo_bbs = 5000
WHERE pacote_id IS NULL;