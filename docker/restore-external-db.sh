#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

DUMP_FILE="${DUMP_FILE:-$ROOT_DIR/Banco de dados/db_cluster-11-02-2026@14-28-52.backup (1).gz}"
TARGET_DATABASE_URL="${1:-${DATABASE_URL:-}}"
RESTORE_LOG="${RESTORE_LOG:-$ROOT_DIR/docker-data/restore-external.log}"

if [[ -z "$TARGET_DATABASE_URL" ]]; then
  echo "Uso: DATABASE_URL=postgresql://... bash ./docker/restore-external-db.sh" >&2
  echo "Ou:   bash ./docker/restore-external-db.sh postgresql://..." >&2
  exit 1
fi

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "Dump não encontrado: $DUMP_FILE" >&2
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "psql não encontrado. Instale o cliente PostgreSQL antes de restaurar o dump." >&2
  exit 1
fi

mkdir -p "$(dirname "$RESTORE_LOG")"

echo "Validando conexão com o PostgreSQL de destino..."
psql "$TARGET_DATABASE_URL" -c "select 1" >/dev/null

if psql "$TARGET_DATABASE_URL" -tAc "select to_regclass('public.usuarios') is not null" | grep -q t; then
  echo "A base de destino já contém public.usuarios. A restauração foi interrompida para evitar sobrescrita acidental." >&2
  echo "Se a intenção é restaurar mesmo assim, apague a base de destino ou crie outra base vazia no Render." >&2
  exit 1
fi

echo "Restaurando dump em $RESTORE_LOG..."
gunzip -c "$DUMP_FILE" | psql -v ON_ERROR_STOP=1 "$TARGET_DATABASE_URL" >"$RESTORE_LOG" 2>&1

echo "Verificando objetos críticos..."
psql -v ON_ERROR_STOP=1 "$TARGET_DATABASE_URL" <<'SQL'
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

echo "Restore concluído com sucesso."
