-- 1) Allow multiple packages per tipo (remove UNIQUE(tipo))
ALTER TABLE public.pacotes
  DROP CONSTRAINT IF EXISTS pacotes_tipo_key;

-- 2) Guarantee embed auto-reactivation via Realtime on chatbots updates
ALTER TABLE public.chatbots REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'chatbots'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.chatbots';
  END IF;
END
$$;