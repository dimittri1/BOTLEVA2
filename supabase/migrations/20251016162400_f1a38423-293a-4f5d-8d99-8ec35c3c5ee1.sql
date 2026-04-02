-- Add n8n endpoint URL field to chatbots table
ALTER TABLE public.chatbots 
ADD COLUMN n8n_endpoint_url text;

COMMENT ON COLUMN public.chatbots.n8n_endpoint_url IS 'URL do endpoint n8n para integração. Se configurado, o chatbot responde via n8n ao invés da API padrão.';