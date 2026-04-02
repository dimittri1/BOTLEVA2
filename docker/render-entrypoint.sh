#!/bin/sh
set -eu

DUMP_FILE="${DUMP_FILE:-/app/Banco de dados/db_cluster-11-02-2026@14-28-52.backup (1).gz}"
RESTORE_LOG="${RESTORE_LOG:-/app/data/restore.log}"
AUTO_RESTORE_DATABASE_DUMP="${AUTO_RESTORE_DATABASE_DUMP:-false}"

wait_for_database() {
  attempts=0

  until psql "$DATABASE_URL" -c "select 1" >/dev/null 2>&1; do
    attempts=$((attempts + 1))

    if [ "$attempts" -ge 60 ]; then
      echo "PostgreSQL indisponível após 60 tentativas." >&2
      exit 1
    fi

    sleep 2
  done
}

restore_database_if_needed() {
  if [ "$AUTO_RESTORE_DATABASE_DUMP" != "true" ]; then
    return
  fi

  if [ -z "${DATABASE_URL:-}" ]; then
    echo "AUTO_RESTORE_DATABASE_DUMP=true, mas DATABASE_URL não foi definido." >&2
    exit 1
  fi

  if [ ! -f "$DUMP_FILE" ]; then
    echo "AUTO_RESTORE_DATABASE_DUMP=true, mas o dump não foi encontrado em $DUMP_FILE." >&2
    exit 1
  fi

  mkdir -p "$(dirname "$RESTORE_LOG")"

  echo "Aguardando PostgreSQL para verificar restore..."
  wait_for_database

  if psql "$DATABASE_URL" -tAc "select to_regclass('public.usuarios') is not null" | grep -q t; then
    echo "Banco já inicializado; restore automático ignorado."
    return
  fi

  echo "Banco vazio; restaurando dump inicial..."
  gunzip -c "$DUMP_FILE" | psql -v ON_ERROR_STOP=1 "$DATABASE_URL" >"$RESTORE_LOG" 2>&1

  echo "Validando objetos críticos do restore..."
  psql -v ON_ERROR_STOP=1 "$DATABASE_URL" <<'SQL'
DO $$
BEGIN
  IF to_regclass('public.usuarios') IS NULL THEN
    RAISE EXCEPTION 'Tabela public.usuarios não foi restaurada';
  END IF;
  IF to_regclass('public.chatbots') IS NULL THEN
    RAISE EXCEPTION 'Tabela public.chatbots não foi restaurada';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'save_chatbot'
  ) THEN
    RAISE EXCEPTION 'Função public.save_chatbot não foi restaurada';
  END IF;
END $$;
SQL
}

restore_database_if_needed

exec "$@"
