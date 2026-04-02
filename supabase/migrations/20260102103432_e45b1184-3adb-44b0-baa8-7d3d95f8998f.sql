-- Adicionar coluna de detalhes ao pacote (array de strings personalizados)
ALTER TABLE public.pacotes 
ADD COLUMN IF NOT EXISTS detalhes text[] DEFAULT '{}';

-- Comentário explicativo
COMMENT ON COLUMN public.pacotes.detalhes IS 'Lista de detalhes/features do pacote (ex: Agente, Assistente, etc.)';