-- Adicionar colunas para configurações de "Sobre" e sugestões personalizadas
ALTER TABLE public.chatbots 
ADD COLUMN IF NOT EXISTS about_config JSONB DEFAULT '{"description": "", "subtitle": "", "specialties": [], "functionalities": []}'::jsonb,
ADD COLUMN IF NOT EXISTS custom_suggestions TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Comentários para documentação
COMMENT ON COLUMN public.chatbots.about_config IS 'Configurações da página Sobre do chatbot (descrição, subtítulo, especialidades, funcionalidades)';
COMMENT ON COLUMN public.chatbots.custom_suggestions IS 'Lista de sugestões personalizadas que aparecem para o usuário';