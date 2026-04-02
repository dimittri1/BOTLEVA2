-- Drop existing function first to avoid return type conflict
DROP FUNCTION IF EXISTS public.save_chatbot(UUID, UUID, JSONB);

-- Recreate function with support for about_config and custom_suggestions
CREATE OR REPLACE FUNCTION public.save_chatbot(
  p_user_id UUID,
  p_chatbot_id UUID DEFAULT NULL,
  p_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS SETOF public.chatbots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chatbot_id UUID;
  v_is_admin BOOLEAN;
BEGIN
  -- Estabelecer contexto do usuário
  PERFORM set_config('app.current_user_id', p_user_id::text, true);

  -- Verificar se é admin
  SELECT tipo = 'admin' INTO v_is_admin
  FROM usuarios WHERE id = p_user_id;

  -- Se chatbot_id foi fornecido, é UPDATE
  IF p_chatbot_id IS NOT NULL THEN
    UPDATE chatbots SET
      nome = COALESCE(p_payload->>'nome', nome),
      icone_url = COALESCE(p_payload->>'icone_url', icone_url),
      categoria_id = CASE 
        WHEN p_payload->>'categoria_id' IS NULL OR p_payload->>'categoria_id' = '' THEN categoria_id
        ELSE (p_payload->>'categoria_id')::uuid 
      END,
      system_prompt = COALESCE(p_payload->>'system_prompt', system_prompt),
      url_base = COALESCE(p_payload->>'url_base', url_base),
      usuario_id = CASE 
        WHEN v_is_admin AND p_payload->>'usuario_id' IS NOT NULL AND p_payload->>'usuario_id' != '' 
        THEN (p_payload->>'usuario_id')::uuid 
        ELSE usuario_id 
      END,
      pacote_id = CASE 
        WHEN p_payload->>'pacote_id' IS NULL OR p_payload->>'pacote_id' = '' THEN pacote_id
        ELSE (p_payload->>'pacote_id')::uuid 
      END,
      temperatura = COALESCE((p_payload->>'temperatura')::numeric, temperatura),
      modos = COALESCE(p_payload->'modos', modos),
      iframe_config = COALESCE(p_payload->'iframe_config', iframe_config),
      response_format = COALESCE(p_payload->'response_format', response_format),
      modo_conteudos = COALESCE(p_payload->'modo_conteudos', modo_conteudos),
      n8n_endpoint_url = COALESCE(p_payload->>'n8n_endpoint_url', n8n_endpoint_url),
      style_config = COALESCE(p_payload->'style_config', style_config),
      estender_iframe = COALESCE((p_payload->>'estender_iframe')::boolean, estender_iframe),
      about_config = COALESCE(p_payload->'about_config', about_config),
      custom_suggestions = CASE 
        WHEN p_payload->'custom_suggestions' IS NOT NULL 
        THEN ARRAY(SELECT jsonb_array_elements_text(p_payload->'custom_suggestions'))
        ELSE custom_suggestions 
      END,
      atualizado_em = NOW()
    WHERE id = p_chatbot_id;

    RETURN QUERY SELECT * FROM chatbots WHERE id = p_chatbot_id;
  ELSE
    -- INSERT novo chatbot
    INSERT INTO chatbots (
      nome,
      icone_url,
      categoria_id,
      system_prompt,
      url_base,
      usuario_id,
      pacote_id,
      temperatura,
      modos,
      iframe_config,
      response_format,
      modo_conteudos,
      n8n_endpoint_url,
      style_config,
      estender_iframe,
      about_config,
      custom_suggestions,
      saldo_bbs
    ) VALUES (
      p_payload->>'nome',
      COALESCE(p_payload->>'icone_url', ''),
      CASE WHEN p_payload->>'categoria_id' IS NULL OR p_payload->>'categoria_id' = '' THEN NULL ELSE (p_payload->>'categoria_id')::uuid END,
      p_payload->>'system_prompt',
      COALESCE(p_payload->>'url_base', ''),
      CASE 
        WHEN v_is_admin AND p_payload->>'usuario_id' IS NOT NULL AND p_payload->>'usuario_id' != '' 
        THEN (p_payload->>'usuario_id')::uuid 
        ELSE p_user_id 
      END,
      CASE WHEN p_payload->>'pacote_id' IS NULL OR p_payload->>'pacote_id' = '' THEN NULL ELSE (p_payload->>'pacote_id')::uuid END,
      COALESCE((p_payload->>'temperatura')::numeric, 0.7),
      COALESCE(p_payload->'modos', '{"inicio": true, "conversa": true, "ajuda": true}'::jsonb),
      COALESCE(p_payload->'iframe_config', '{"allowedModes": ["conversa"], "defaultMode": "conversa", "extendEnabled": false}'::jsonb),
      COALESCE(p_payload->'response_format', '{"markdown": true, "links": true}'::jsonb),
      COALESCE(p_payload->'modo_conteudos', '{"inicio": "", "ajuda": "", "conversa": ""}'::jsonb),
      COALESCE(p_payload->>'n8n_endpoint_url', ''),
      COALESCE(p_payload->'style_config', '{}'::jsonb),
      COALESCE((p_payload->>'estender_iframe')::boolean, false),
      COALESCE(p_payload->'about_config', '{"description": "", "subtitle": "", "specialties": [], "functionalities": []}'::jsonb),
      CASE 
        WHEN p_payload->'custom_suggestions' IS NOT NULL 
        THEN ARRAY(SELECT jsonb_array_elements_text(p_payload->'custom_suggestions'))
        ELSE ARRAY[]::TEXT[]
      END,
      0
    )
    RETURNING id INTO v_chatbot_id;

    RETURN QUERY SELECT * FROM chatbots WHERE id = v_chatbot_id;
  END IF;
END;
$$;

-- Garantir permissões
GRANT EXECUTE ON FUNCTION public.save_chatbot(UUID, UUID, JSONB) TO anon, authenticated;