-- Atualizar função admin_upsert_pacote para incluir detalhes
CREATE OR REPLACE FUNCTION public.admin_upsert_pacote(
  p_user_id uuid, 
  p_nome text, 
  p_bbs_incluidos integer, 
  p_preco_kz numeric, 
  p_custo_por_bb numeric, 
  p_tipo tipo_pacote DEFAULT 'starter'::tipo_pacote, 
  p_pacote_id uuid DEFAULT NULL::uuid, 
  p_ativo boolean DEFAULT true,
  p_detalhes text[] DEFAULT '{}'::text[]
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id_required';
  END IF;

  IF NOT public.is_admin_user(p_user_id) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_pacote_id IS NULL THEN
    -- Criar novo pacote
    INSERT INTO public.pacotes (nome, tipo, bbs_incluidos, preco_kz, custo_por_bb, ativo, detalhes)
    VALUES (p_nome, p_tipo, p_bbs_incluidos, p_preco_kz, p_custo_por_bb, p_ativo, p_detalhes)
    RETURNING id INTO v_id;
  ELSE
    -- Atualizar pacote existente
    UPDATE public.pacotes
    SET
      nome = p_nome,
      tipo = p_tipo,
      bbs_incluidos = p_bbs_incluidos,
      preco_kz = p_preco_kz,
      custo_por_bb = p_custo_por_bb,
      ativo = p_ativo,
      detalhes = p_detalhes,
      atualizado_em = now()
    WHERE id = p_pacote_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'package_not_found';
    END IF;
  END IF;

  RETURN v_id;
END;
$function$;