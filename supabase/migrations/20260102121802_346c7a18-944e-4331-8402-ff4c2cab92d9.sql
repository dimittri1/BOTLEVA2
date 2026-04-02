-- CORREÇÃO ÚNICA: Restaurar saldo correto do bot NEVES BENDIA
-- Fórmula: saldo_bbs = pacote.bbs_incluidos + total_recargas - bbs_consumidos

UPDATE public.chatbots
SET 
  saldo_bbs = 2003.60,
  bloqueado = false,
  atualizado_em = now()
WHERE id = 'fa0887b4-9525-4cc5-97b0-c8ea31bccf80';

-- Criar função para recalcular saldo de qualquer chatbot de forma segura
-- Isso evita que alterações de pacote sobrescrevam recargas
CREATE OR REPLACE FUNCTION public.recalculate_chatbot_balance(p_chatbot_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_pacote_bbs INTEGER;
  v_total_recargas NUMERIC;
  v_consumido NUMERIC;
  v_saldo_novo NUMERIC;
BEGIN
  -- Buscar BBs do pacote
  SELECT COALESCE(p.bbs_incluidos, 5000)
  INTO v_pacote_bbs
  FROM chatbots c
  LEFT JOIN pacotes p ON p.id = c.pacote_id
  WHERE c.id = p_chatbot_id;
  
  -- Buscar consumo atual
  SELECT COALESCE(bbs_consumidos, 0)
  INTO v_consumido
  FROM chatbots
  WHERE id = p_chatbot_id;
  
  -- Buscar total de recargas
  SELECT COALESCE(SUM(bbs_adicionados), 0)
  INTO v_total_recargas
  FROM historico_recargas
  WHERE chatbot_id = p_chatbot_id;
  
  -- Calcular saldo correto
  v_saldo_novo := GREATEST(0, v_pacote_bbs + v_total_recargas - v_consumido);
  
  -- Atualizar chatbot
  UPDATE chatbots
  SET 
    saldo_bbs = v_saldo_novo,
    bloqueado = (v_saldo_novo <= 0),
    atualizado_em = now()
  WHERE id = p_chatbot_id;
  
  RETURN jsonb_build_object(
    'sucesso', true,
    'pacote_bbs', v_pacote_bbs,
    'total_recargas', v_total_recargas,
    'consumido', v_consumido,
    'saldo_novo', v_saldo_novo
  );
END;
$$;