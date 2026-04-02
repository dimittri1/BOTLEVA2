-- RPC para criar/editar pacotes sem erro de RLS
CREATE OR REPLACE FUNCTION public.admin_upsert_pacote(
  p_user_id uuid,
  p_nome text,
  p_bbs_incluidos integer,
  p_preco_kz numeric,
  p_custo_por_bb numeric,
  p_tipo public.tipo_pacote DEFAULT 'starter',
  p_pacote_id uuid DEFAULT NULL,
  p_ativo boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
    INSERT INTO public.pacotes (nome, tipo, bbs_incluidos, preco_kz, custo_por_bb, ativo)
    VALUES (p_nome, p_tipo, p_bbs_incluidos, p_preco_kz, p_custo_por_bb, p_ativo)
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
      atualizado_em = now()
    WHERE id = p_pacote_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'package_not_found';
    END IF;
  END IF;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_upsert_pacote(uuid, text, integer, numeric, numeric, public.tipo_pacote, uuid, boolean)
TO anon, authenticated;