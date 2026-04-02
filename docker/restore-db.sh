#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="/workspace"
DUMP_FILE="$ROOT_DIR/Banco de dados/db_cluster-11-02-2026@14-28-52.backup (1).gz"
APP_DATA_DIR="$ROOT_DIR/docker-data"
STORAGE_DIR="$APP_DATA_DIR/storage"
RESTORE_LOG="$APP_DATA_DIR/restore.log"

mkdir -p "$APP_DATA_DIR" "$STORAGE_DIR"

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "Dump não encontrado: $DUMP_FILE" >&2
  exit 1
fi

echo "Aguardando conexão ao PostgreSQL..."
until psql -c "select 1" >/dev/null 2>&1; do
  sleep 2
done

if psql -tAc "select to_regclass('public.usuarios') is not null" | grep -q t; then
  echo "Banco já restaurado, ignorando restore."
else
  echo "Restaurando dump completo em postgres..."
  gunzip -c "$DUMP_FILE" | psql -v ON_ERROR_STOP=0 postgres >"$RESTORE_LOG" 2>&1
fi

echo "Verificando objetos críticos..."
psql -v ON_ERROR_STOP=1 postgres <<'SQL'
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

echo "Restore concluído."
