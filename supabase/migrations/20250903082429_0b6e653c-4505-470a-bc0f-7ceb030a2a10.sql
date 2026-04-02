-- Enable realtime for solicitacoes_chatbot table
ALTER TABLE public.solicitacoes_chatbot REPLICA IDENTITY FULL;

-- Add the table to realtime publication  
ALTER PUBLICATION supabase_realtime ADD TABLE public.solicitacoes_chatbot;