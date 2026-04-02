-- Garantir que todos os usuários possam ver categorias dos seus chatbots
-- Atualizar policy para ser mais permissiva com categorias de chatbots atribuídos

-- Recriar policy para permitir leitura de categorias dos chatbots do usuário
DROP POLICY IF EXISTS "user_view_chatbot_categories" ON public.categorias;

CREATE POLICY "user_view_chatbot_categories" 
ON public.categorias 
FOR SELECT
USING (
  -- O usuário pode ver categorias que estão atribuídas a chatbots que ele tem permissão
  id IN (
    SELECT DISTINCT c.categoria_id 
    FROM chatbots c
    WHERE c.categoria_id IS NOT NULL 
    AND (
      c.usuario_id = (current_setting('app.current_user_id', true))::uuid
      OR EXISTS (
        SELECT 1 FROM chatbot_permissoes cp
        WHERE cp.chatbot_id = c.id 
        AND cp.usuario_id = (current_setting('app.current_user_id', true))::uuid
      )
    )
  )
);

-- Também permitir que categorias sem dono (admin-created) sejam visíveis
DROP POLICY IF EXISTS "user_view_admin_categories" ON public.categorias;

CREATE POLICY "user_view_admin_categories" 
ON public.categorias 
FOR SELECT
USING (
  usuario_id IS NULL  -- Categorias criadas por admin (sem dono) são públicas para leitura
);