-- Adicionar campo usuario_id à tabela categorias
ALTER TABLE public.categorias ADD COLUMN usuario_id uuid REFERENCES public.usuarios(id);

-- Criar índice para melhor performance
CREATE INDEX idx_categorias_usuario_id ON public.categorias(usuario_id);

-- Atualizar RLS policies para categorias
DROP POLICY IF EXISTS "Public access for categorias" ON public.categorias;

-- Admin pode ver e gerenciar todas as categorias
CREATE POLICY "Admins podem gerenciar todas categorias"
ON public.categorias
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE usuarios.id = (current_setting('app.current_user_id', true))::uuid
    AND usuarios.tipo = 'admin'
  )
);

-- Usuários podem ver categorias próprias
CREATE POLICY "Usuários veem suas próprias categorias"
ON public.categorias
FOR SELECT
USING (
  usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Usuários podem criar suas próprias categorias
CREATE POLICY "Usuários podem criar categorias"
ON public.categorias
FOR INSERT
WITH CHECK (
  usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Usuários podem atualizar suas próprias categorias
CREATE POLICY "Usuários podem atualizar suas categorias"
ON public.categorias
FOR UPDATE
USING (
  usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Usuários podem deletar suas próprias categorias
CREATE POLICY "Usuários podem deletar suas categorias"
ON public.categorias
FOR DELETE
USING (
  usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Atualizar RLS policies para chatbots
DROP POLICY IF EXISTS "Allow all operations on chatbots" ON public.chatbots;

-- Admin pode gerenciar todos os chatbots
CREATE POLICY "Admins podem gerenciar todos chatbots"
ON public.chatbots
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE usuarios.id = (current_setting('app.current_user_id', true))::uuid
    AND usuarios.tipo = 'admin'
  )
);

-- Usuários podem ver chatbots onde têm permissão
CREATE POLICY "Usuários veem chatbots com permissão"
ON public.chatbots
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = chatbots.id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id', true))::uuid
  )
);

-- Usuários podem atualizar chatbots onde têm permissão de edição
CREATE POLICY "Usuários podem editar chatbots permitidos"
ON public.chatbots
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = chatbots.id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id', true))::uuid
    AND chatbot_permissoes.pode_editar = true
  )
);

-- Atualizar RLS policies para chatbot_permissoes
DROP POLICY IF EXISTS "Allow all operations on chatbot_permissoes" ON public.chatbot_permissoes;

-- Admin pode gerenciar todas as permissões
CREATE POLICY "Admins podem gerenciar permissões"
ON public.chatbot_permissoes
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE usuarios.id = (current_setting('app.current_user_id', true))::uuid
    AND usuarios.tipo = 'admin'
  )
);

-- Usuários podem ver suas próprias permissões
CREATE POLICY "Usuários veem suas permissões"
ON public.chatbot_permissoes
FOR SELECT
USING (
  usuario_id = (current_setting('app.current_user_id', true))::uuid
);

-- Atualizar RLS policies para logs
DROP POLICY IF EXISTS "Allow all operations on logs_chatbot" ON public.logs_chatbot;

-- Admin pode ver todos os logs
CREATE POLICY "Admins podem ver todos logs"
ON public.logs_chatbot
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE usuarios.id = (current_setting('app.current_user_id', true))::uuid
    AND usuarios.tipo = 'admin'
  )
);

-- Usuários podem ver logs de chatbots que têm permissão
CREATE POLICY "Usuários veem logs permitidos"
ON public.logs_chatbot
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = logs_chatbot.chatbot_id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id', true))::uuid
    AND chatbot_permissoes.pode_ver_logs = true
  )
);

-- Permitir inserção de logs (necessário para funcionamento do chatbot)
CREATE POLICY "Permitir inserção de logs"
ON public.logs_chatbot
FOR INSERT
WITH CHECK (true);

-- Similar para logs_n8n
DROP POLICY IF EXISTS "Allow all operations on logs_n8n" ON public.logs_n8n;

CREATE POLICY "Admins podem ver todos logs n8n"
ON public.logs_n8n
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.usuarios
    WHERE usuarios.id = (current_setting('app.current_user_id', true))::uuid
    AND usuarios.tipo = 'admin'
  )
);

CREATE POLICY "Usuários veem logs n8n permitidos"
ON public.logs_n8n
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = logs_n8n.chatbot_id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id', true))::uuid
    AND chatbot_permissoes.pode_ver_logs = true
  )
);

CREATE POLICY "Permitir inserção de logs n8n"
ON public.logs_n8n
FOR INSERT
WITH CHECK (true);