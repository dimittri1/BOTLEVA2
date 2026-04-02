-- Função robusta para atualizar status/observações de solicitações via backend (evita falhas de contexto RLS)
CREATE OR REPLACE FUNCTION public.admin_update_solicitacao_status(
  p_user_id uuid,
  p_solicitacao_id uuid,
  p_status text,
  p_observacoes text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  status text,
  observacoes_admin text,
  respondido_por uuid,
  atualizado_em timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id_required';
  END IF;

  IF p_solicitacao_id IS NULL THEN
    RAISE EXCEPTION 'solicitacao_id_required';
  END IF;

  IF NOT public.is_admin_user(p_user_id) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  -- Atualiza e retorna a linha atualizada (sem depender de RLS no client)
  RETURN QUERY
  UPDATE public.solicitacoes_chatbot s
  SET
    status = p_status,
    atualizado_em = now(),
    respondido_por = p_user_id,
    -- Se não veio observação nova, mantém a existente (evita “sumir” mensagem)
    observacoes_admin = COALESCE(p_observacoes, s.observacoes_admin)
  WHERE s.id = p_solicitacao_id
  RETURNING s.id, s.status, s.observacoes_admin, s.respondido_por, s.atualizado_em;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'request_not_found_or_not_updated';
  END IF;
END;
$$;