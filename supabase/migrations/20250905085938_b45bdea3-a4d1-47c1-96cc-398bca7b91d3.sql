-- Atualizar a estrutura de dados dos chatbots existentes para incluir o campo conversa no modo_conteudos
-- Os chatbots existentes que não tem o campo conversa receberão uma mensagem padrão

UPDATE public.chatbots 
SET modo_conteudos = jsonb_set(
  COALESCE(modo_conteudos, '{}'::jsonb), 
  '{conversa}', 
  '"Olá! Estou aqui para ajudar. Como posso te apoiar hoje?"',
  true
)
WHERE modo_conteudos IS NULL 
   OR NOT (modo_conteudos ? 'conversa');