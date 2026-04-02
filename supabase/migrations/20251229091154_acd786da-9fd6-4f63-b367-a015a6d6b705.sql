-- Add policy to allow users to SELECT categories used by their chatbots
-- This fixes the issue where categories created by admin (with null usuario_id) 
-- are not visible to final users who have chatbots in those categories

CREATE POLICY "user_view_chatbot_categories" ON public.categorias
FOR SELECT
USING (
  id IN (
    SELECT DISTINCT categoria_id 
    FROM public.chatbots 
    WHERE categoria_id IS NOT NULL
    AND (
      -- User owns the chatbot
      usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
      OR
      -- User has permission on the chatbot
      EXISTS (
        SELECT 1 FROM public.chatbot_permissoes 
        WHERE chatbot_permissoes.chatbot_id = chatbots.id 
        AND chatbot_permissoes.usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
      )
    )
  )
);