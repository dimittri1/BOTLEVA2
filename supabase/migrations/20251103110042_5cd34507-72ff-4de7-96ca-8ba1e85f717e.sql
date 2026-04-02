-- Função para verificar se usuário é admin de forma segura
CREATE OR REPLACE FUNCTION public.is_admin_user(user_uuid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = user_uuid AND tipo = 'admin'::user_type
  );
$$;

-- Dropar policies existentes que estão bloqueando
DROP POLICY IF EXISTS "Admins podem gerenciar todos chatbots" ON chatbots;
DROP POLICY IF EXISTS "Usuários veem chatbots com permissão" ON chatbots;
DROP POLICY IF EXISTS "Usuários podem editar chatbots permitidos" ON chatbots;

DROP POLICY IF EXISTS "Admins podem gerenciar todas categorias" ON categorias;
DROP POLICY IF EXISTS "Usuários veem suas próprias categorias" ON categorias;
DROP POLICY IF EXISTS "Usuários podem criar categorias" ON categorias;
DROP POLICY IF EXISTS "Usuários podem atualizar suas categorias" ON categorias;
DROP POLICY IF EXISTS "Usuários podem deletar suas categorias" ON categorias;

DROP POLICY IF EXISTS "Admins podem gerenciar permissões" ON chatbot_permissoes;
DROP POLICY IF EXISTS "Usuários veem suas permissões" ON chatbot_permissoes;

-- ============================================================
-- POLICIES PARA CHATBOTS
-- ============================================================

-- Admins veem TUDO
CREATE POLICY "admin_select_all_chatbots" 
ON chatbots FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Admins podem fazer TUDO
CREATE POLICY "admin_all_chatbots" 
ON chatbots FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Usuários normais veem chatbots com permissão
CREATE POLICY "user_select_permitted_chatbots" 
ON chatbots FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = chatbots.id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
  )
);

-- Usuários normais podem editar chatbots permitidos
CREATE POLICY "user_update_permitted_chatbots" 
ON chatbots FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = chatbots.id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
    AND chatbot_permissoes.pode_editar = true
  )
);

-- ============================================================
-- POLICIES PARA CATEGORIAS
-- ============================================================

-- Admins veem TODAS categorias
CREATE POLICY "admin_select_all_categorias" 
ON categorias FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Admins podem fazer TUDO com categorias
CREATE POLICY "admin_all_categorias" 
ON categorias FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Usuários normais veem suas categorias
CREATE POLICY "user_select_own_categorias" 
ON categorias FOR SELECT 
USING (usuario_id = (current_setting('app.current_user_id'::text, true))::uuid);

-- Usuários normais criam suas categorias
CREATE POLICY "user_insert_own_categorias" 
ON categorias FOR INSERT 
WITH CHECK (usuario_id = (current_setting('app.current_user_id'::text, true))::uuid);

-- Usuários normais atualizam suas categorias
CREATE POLICY "user_update_own_categorias" 
ON categorias FOR UPDATE 
USING (usuario_id = (current_setting('app.current_user_id'::text, true))::uuid);

-- Usuários normais deletam suas categorias
CREATE POLICY "user_delete_own_categorias" 
ON categorias FOR DELETE 
USING (usuario_id = (current_setting('app.current_user_id'::text, true))::uuid);

-- ============================================================
-- POLICIES PARA PERMISSÕES
-- ============================================================

-- Admins veem TODAS permissões
CREATE POLICY "admin_select_all_permissoes" 
ON chatbot_permissoes FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Admins podem fazer TUDO com permissões
CREATE POLICY "admin_all_permissoes" 
ON chatbot_permissoes FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM usuarios 
    WHERE id = (current_setting('app.current_user_id'::text, true))::uuid 
    AND tipo = 'admin'::user_type
  )
);

-- Usuários normais veem suas permissões
CREATE POLICY "user_select_own_permissoes" 
ON chatbot_permissoes FOR SELECT 
USING (usuario_id = (current_setting('app.current_user_id'::text, true))::uuid);