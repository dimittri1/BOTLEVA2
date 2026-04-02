-- Add modo_conteudos column to chatbots table
ALTER TABLE public.chatbots 
ADD COLUMN modo_conteudos jsonb DEFAULT '{"inicio": "", "ajuda": ""}'::jsonb;