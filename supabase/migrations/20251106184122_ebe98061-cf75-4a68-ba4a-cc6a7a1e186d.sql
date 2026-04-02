-- Corrigir política de INSERT na tabela chatbots
-- Remover a política antiga que depende de set_current_user_id
DROP POLICY IF EXISTS "user_insert_own_chatbots" ON public.chatbots;

-- Criar nova política que permite INSERT quando usuario_id é válido
-- A validação de quem pode criar para quem é feita na aplicação
CREATE POLICY "allow_insert_chatbots_with_valid_user"
ON public.chatbots
FOR INSERT
WITH CHECK (
  usuario_id IS NOT NULL 
  AND EXISTS (
    SELECT 1 FROM public.usuarios 
    WHERE id = usuario_id 
    AND ativo = true
  )
);

-- Adicionar comentário explicativo
COMMENT ON POLICY "allow_insert_chatbots_with_valid_user" ON public.chatbots IS 
'Permite inserção de chatbots quando usuario_id é válido e existe na tabela usuarios. A validação de permissões (admin vs user) é feita no nível da aplicação.';