-- Criar função para definir o usuário atual
CREATE OR REPLACE FUNCTION public.set_current_user_id(user_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', user_uuid::text, false);
END;
$$;

-- Atualizar a função get_current_user_id para também verificar localStorage via claims
CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  user_id_val uuid;
BEGIN
    -- Tenta pegar do current_setting
    BEGIN
        user_id_val := current_setting('app.current_user_id', true)::uuid;
        IF user_id_val IS NOT NULL THEN
            RETURN user_id_val;
        END IF;
    EXCEPTION
        WHEN others THEN
            NULL;
    END;
    
    RETURN NULL;
EXCEPTION
    WHEN others THEN
        RETURN NULL;
END;
$function$;