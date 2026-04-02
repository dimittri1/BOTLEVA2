-- Create logs_n8n table to capture all n8n attempts, responses, and fallbacks
CREATE TABLE IF NOT EXISTS public.logs_n8n (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  chatbot_id UUID NOT NULL,
  usuario_id UUID NULL,
  sessao_id TEXT NULL,
  mensagem TEXT NOT NULL,
  payload JSONB NULL,
  status_http INT NULL,
  sucesso BOOLEAN NOT NULL DEFAULT false,
  resposta_texto TEXT NULL,
  resposta_json JSONB NULL,
  latencia_ms INT NULL,
  erro TEXT NULL,
  fallback_ativado BOOLEAN NOT NULL DEFAULT false,
  dominio TEXT NULL,
  url_pagina TEXT NULL,
  user_agent TEXT NULL,
  ip_address TEXT NULL
);

-- Enable RLS and allow all operations (consistent with existing project policies)
ALTER TABLE public.logs_n8n ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'logs_n8n' AND policyname = 'Allow all operations on logs_n8n'
  ) THEN
    CREATE POLICY "Allow all operations on logs_n8n"
    ON public.logs_n8n
    FOR ALL
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;

-- Helpful index for filtering by chatbot
CREATE INDEX IF NOT EXISTS idx_logs_n8n_chatbot_id ON public.logs_n8n (chatbot_id);
CREATE INDEX IF NOT EXISTS idx_logs_n8n_criado_em ON public.logs_n8n (criado_em DESC);
