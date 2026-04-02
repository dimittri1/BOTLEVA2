-- ========================================
-- Criar trigger de permissões padrão e política de INSERT em chatbot_permissoes
-- ========================================

-- Função de trigger
CREATE OR REPLACE FUNCTION public.create_default_chatbot_permissions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.usuario_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.chatbot_permissoes cp
    WHERE cp.chatbot_id = NEW.id AND cp.usuario_id = NEW.usuario_id
  ) THEN
    INSERT INTO public.chatbot_permissoes (
      chatbot_id,
      usuario_id,
      pode_editar,
      pode_personalizar,
      pode_copiar_embed,
      pode_mudar_modos,
      pode_ver_logs,
      pode_mudar_temperatura
    ) VALUES (
      NEW.id,
      NEW.usuario_id,
      true, true, true, true, true, true
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger (criar se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_create_default_permissions'
  ) THEN
    CREATE TRIGGER trg_create_default_permissions
    AFTER INSERT ON public.chatbots
    FOR EACH ROW
    EXECUTE FUNCTION public.create_default_chatbot_permissions();
  END IF;
END $$;

-- Recriar política de INSERT de forma idempotente
DROP POLICY IF EXISTS "user_insert_own_permissions" ON public.chatbot_permissoes;
CREATE POLICY "user_insert_own_permissions"
ON public.chatbot_permissoes
FOR INSERT
TO public
WITH CHECK (
  usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
  AND EXISTS (
    SELECT 1 FROM public.chatbots c
    WHERE c.id = chatbot_permissoes.chatbot_id
      AND c.usuario_id = (current_setting('app.current_user_id'::text, true))::uuid
  )
);

COMMENT ON POLICY "user_insert_own_permissions" ON public.chatbot_permissoes IS
'Usuário pode criar permissões apenas para chatbots que ele mesmo possui. Admins já possuem acesso TOTAL via admin_all_permissoes.';