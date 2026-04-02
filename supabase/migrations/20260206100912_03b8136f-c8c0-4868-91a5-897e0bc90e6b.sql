-- Create a single-call chatbot save RPC to avoid RLS context loss across HTTP requests
-- This function sets app.current_user_id inside the same DB call and then performs INSERT/UPDATE.

CREATE OR REPLACE FUNCTION public.save_chatbot(
  p_user_id uuid,
  p_chatbot_id uuid DEFAULT NULL,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS public.chatbots
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_input RECORD;
  v_row public.chatbots;
BEGIN
  -- Ensure RLS context is available within this same request
  PERFORM set_config('app.current_user_id', p_user_id::text, true);

  -- Extract known fields from JSON payload (frontend validates UUIDs before sending)
  SELECT *
  INTO v_input
  FROM jsonb_to_record(p_payload) AS x(
    nome text,
    system_prompt text,
    url_base text,
    icone_url text,
    categoria_id uuid,
    usuario_id uuid,
    pacote_id uuid,
    saldo_bbs numeric,
    bloqueado boolean,
    modos jsonb,
    iframe_config jsonb,
    response_format jsonb,
    modo_conteudos jsonb,
    style_config jsonb,
    n8n_endpoint_url text,
    temperatura numeric,
    estender_iframe boolean
  );

  IF p_chatbot_id IS NULL THEN
    INSERT INTO public.chatbots (
      nome,
      system_prompt,
      url_base,
      icone_url,
      categoria_id,
      usuario_id,
      pacote_id,
      saldo_bbs,
      bloqueado,
      modos,
      iframe_config,
      response_format,
      modo_conteudos,
      style_config,
      n8n_endpoint_url,
      temperatura,
      estender_iframe
    )
    VALUES (
      v_input.nome,
      v_input.system_prompt,
      v_input.url_base,
      v_input.icone_url,
      v_input.categoria_id,
      v_input.usuario_id,
      v_input.pacote_id,
      v_input.saldo_bbs,
      v_input.bloqueado,
      COALESCE(v_input.modos, '{"inicio": true, "conversa": true, "ajuda": true}'::jsonb),
      COALESCE(v_input.iframe_config, '{"allowedModes": ["conversa"], "defaultMode": "conversa", "extendEnabled": false}'::jsonb),
      COALESCE(v_input.response_format, '{"markdown": true, "links": true}'::jsonb),
      COALESCE(v_input.modo_conteudos, '{"inicio": "", "ajuda": "", "conversa": ""}'::jsonb),
      v_input.style_config,
      v_input.n8n_endpoint_url,
      COALESCE(v_input.temperatura, 0.7),
      COALESCE(v_input.estender_iframe, false)
    )
    RETURNING * INTO v_row;

    -- Create default permission row for the owner (best-effort, but in the same request)
    IF v_row.id IS NOT NULL AND v_row.usuario_id IS NOT NULL THEN
      INSERT INTO public.chatbot_permissoes (
        chatbot_id,
        usuario_id,
        pode_editar,
        pode_personalizar,
        pode_copiar_embed,
        pode_mudar_modos,
        pode_ver_logs,
        pode_mudar_temperatura
      )
      SELECT
        v_row.id,
        v_row.usuario_id,
        true,
        true,
        true,
        true,
        true,
        true
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.chatbot_permissoes p
        WHERE p.chatbot_id = v_row.id
          AND p.usuario_id = v_row.usuario_id
      );
    END IF;

  ELSE
    UPDATE public.chatbots c
    SET
      nome = CASE WHEN p_payload ? 'nome' THEN v_input.nome ELSE c.nome END,
      system_prompt = CASE WHEN p_payload ? 'system_prompt' THEN v_input.system_prompt ELSE c.system_prompt END,
      url_base = CASE WHEN p_payload ? 'url_base' THEN v_input.url_base ELSE c.url_base END,
      icone_url = CASE WHEN p_payload ? 'icone_url' THEN v_input.icone_url ELSE c.icone_url END,
      categoria_id = CASE WHEN p_payload ? 'categoria_id' THEN v_input.categoria_id ELSE c.categoria_id END,
      usuario_id = CASE WHEN p_payload ? 'usuario_id' THEN v_input.usuario_id ELSE c.usuario_id END,
      pacote_id = CASE WHEN p_payload ? 'pacote_id' THEN v_input.pacote_id ELSE c.pacote_id END,
      saldo_bbs = CASE WHEN p_payload ? 'saldo_bbs' THEN v_input.saldo_bbs ELSE c.saldo_bbs END,
      bloqueado = CASE WHEN p_payload ? 'bloqueado' THEN v_input.bloqueado ELSE c.bloqueado END,
      modos = CASE WHEN p_payload ? 'modos' THEN v_input.modos ELSE c.modos END,
      iframe_config = CASE WHEN p_payload ? 'iframe_config' THEN v_input.iframe_config ELSE c.iframe_config END,
      response_format = CASE WHEN p_payload ? 'response_format' THEN v_input.response_format ELSE c.response_format END,
      modo_conteudos = CASE WHEN p_payload ? 'modo_conteudos' THEN v_input.modo_conteudos ELSE c.modo_conteudos END,
      style_config = CASE WHEN p_payload ? 'style_config' THEN v_input.style_config ELSE c.style_config END,
      n8n_endpoint_url = CASE WHEN p_payload ? 'n8n_endpoint_url' THEN v_input.n8n_endpoint_url ELSE c.n8n_endpoint_url END,
      temperatura = CASE WHEN p_payload ? 'temperatura' THEN v_input.temperatura ELSE c.temperatura END,
      estender_iframe = CASE WHEN p_payload ? 'estender_iframe' THEN v_input.estender_iframe ELSE c.estender_iframe END
    WHERE c.id = p_chatbot_id
    RETURNING * INTO v_row;
  END IF;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Atualização não aplicada (nenhuma linha afetada).';
  END IF;

  RETURN v_row;
END;
$$;