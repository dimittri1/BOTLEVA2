-- Ensure RPC is callable from the web client (anon/authenticated)
GRANT EXECUTE ON FUNCTION public.save_chatbot(uuid, uuid, jsonb) TO anon, authenticated;