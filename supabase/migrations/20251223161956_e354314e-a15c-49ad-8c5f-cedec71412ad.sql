-- Fix RLS blocking inserts + guarantee unique recharge codes

-- Ensure RLS is enabled
ALTER TABLE public.codigos_recarga ENABLE ROW LEVEL SECURITY;

-- Enforce uniqueness of codigo at DB level
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'codigos_recarga_codigo_key'
  ) THEN
    ALTER TABLE public.codigos_recarga
      ADD CONSTRAINT codigos_recarga_codigo_key UNIQUE (codigo);
  END IF;
END$$;

-- Allow reading codes so the admin UI can list them reliably
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'codigos_recarga'
      AND policyname = 'public_read_recharge_codes'
  ) THEN
    CREATE POLICY public_read_recharge_codes
    ON public.codigos_recarga
    FOR SELECT
    USING (true);
  END IF;
END$$;

-- Allow inserting codes when they are attributed to an admin creator
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'codigos_recarga'
      AND policyname = 'insert_recharge_codes_admin_creator'
  ) THEN
    CREATE POLICY insert_recharge_codes_admin_creator
    ON public.codigos_recarga
    FOR INSERT
    WITH CHECK (
      criado_por IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.usuarios u
        WHERE u.id = codigos_recarga.criado_por
          AND u.tipo = 'admin'::public.user_type
      )
    );
  END IF;
END$$;

-- Allow deleting unused codes (admin-created) so admin UI can clean up
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'codigos_recarga'
      AND policyname = 'delete_unused_recharge_codes_admin_creator'
  ) THEN
    CREATE POLICY delete_unused_recharge_codes_admin_creator
    ON public.codigos_recarga
    FOR DELETE
    USING (
      COALESCE(usado, false) = false
      AND EXISTS (
        SELECT 1
        FROM public.usuarios u
        WHERE u.id = codigos_recarga.criado_por
          AND u.tipo = 'admin'::public.user_type
      )
    );
  END IF;
END$$;