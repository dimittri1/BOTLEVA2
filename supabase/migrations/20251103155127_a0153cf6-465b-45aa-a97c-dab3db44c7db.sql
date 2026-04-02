-- ========================================
-- CORREÇÃO CRÍTICA: Permitir que usuários criem seus próprios chatbots
-- ========================================
--
-- PROBLEMA IDENTIFICADO:
-- Quando usuários tentam criar um chatbot, a operação falha silenciosamente
-- porque não existe uma política RLS de INSERT para usuários regulares.
-- Apenas admins podem inserir (via admin_all_chatbots).
--
-- SOLUÇÃO:
-- Criar política que permite usuários criarem chatbots para si mesmos
-- e admins criarem para qualquer usuário.
--
-- ========================================

-- Política: Usuários podem criar chatbots para si mesmos
CREATE POLICY "user_insert_own_chatbots"
ON public.chatbots
FOR INSERT
TO public
WITH CHECK (
  -- Usuário pode criar chatbot para si mesmo
  usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
);

-- Comentário explicativo
COMMENT ON POLICY "user_insert_own_chatbots" ON public.chatbots IS 
'Permite que usuários autenticados criem chatbots associados à sua própria conta. 
O usuario_id do chatbot deve corresponder ao usuário autenticado no contexto da sessão.
Admins podem criar para qualquer usuário através da política admin_all_chatbots.';

-- ========================================
-- MELHORAR POLÍTICA DE DELETE
-- ========================================

-- Política: Usuários podem deletar chatbots onde têm permissão de edição
CREATE POLICY "user_delete_permitted_chatbots"
ON public.chatbots
FOR DELETE
TO public
USING (
  EXISTS (
    SELECT 1 FROM chatbot_permissoes
    WHERE chatbot_permissoes.chatbot_id = chatbots.id
    AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
    AND chatbot_permissoes.pode_editar = true
  )
);

COMMENT ON POLICY "user_delete_permitted_chatbots" ON public.chatbots IS 
'Permite que usuários deletem chatbots onde possuem permissão explícita de edição.
Admins podem deletar qualquer chatbot através da política admin_all_chatbots.';