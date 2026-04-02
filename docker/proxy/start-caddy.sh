#!/bin/sh
set -eu

MODE="${PROXY_TLS_MODE:-internal}"
RAW_SERVER_NAMES="${PROXY_SERVER_NAMES:-localhost,127.0.0.1}"
UPSTREAM="${PROXY_UPSTREAM:-app:3000}"
EMAIL="${PROXY_ADMIN_EMAIL:-}"
EXTERNAL_HTTPS_PORT="${PROXY_HTTPS_EXTERNAL_PORT:-443}"

TLS_DIRECTIVE=""

SERVER_NAMES=""
HTTP_SERVER_NAMES=""
DEFAULT_SNI=""

for raw_name in $(printf '%s' "$RAW_SERVER_NAMES" | tr ',' '\n'); do
  server_name="$(printf '%s' "$raw_name" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
  if [ -z "$server_name" ]; then
    continue
  fi

  if [ -z "$DEFAULT_SNI" ]; then
    DEFAULT_SNI="$server_name"
  fi

  if [ -n "$SERVER_NAMES" ]; then
    SERVER_NAMES="${SERVER_NAMES}, "
    HTTP_SERVER_NAMES="${HTTP_SERVER_NAMES}, "
  fi

  SERVER_NAMES="${SERVER_NAMES}${server_name}"
  HTTP_SERVER_NAMES="${HTTP_SERVER_NAMES}${server_name}"
done

if [ -z "$SERVER_NAMES" ]; then
  echo "PROXY_SERVER_NAMES não pode ficar vazio" >&2
  exit 1
fi

REDIRECT_PORT_SUFFIX=""
if [ -n "$EXTERNAL_HTTPS_PORT" ] && [ "$EXTERNAL_HTTPS_PORT" != "443" ]; then
  REDIRECT_PORT_SUFFIX=":${EXTERNAL_HTTPS_PORT}"
fi

HTTP_SERVER_ADDRESSES=""
for raw_name in $(printf '%s' "$HTTP_SERVER_NAMES" | tr ',' '\n'); do
  server_name="$(printf '%s' "$raw_name" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
  if [ -z "$server_name" ]; then
    continue
  fi

  if [ -n "$HTTP_SERVER_ADDRESSES" ]; then
    HTTP_SERVER_ADDRESSES="${HTTP_SERVER_ADDRESSES}, "
  fi

  HTTP_SERVER_ADDRESSES="${HTTP_SERVER_ADDRESSES}http://${server_name}"
done

case "$MODE" in
  internal)
    TLS_DIRECTIVE="  tls internal"
    ;;
  dual)
    TLS_DIRECTIVE="  tls internal"
    ;;
  off|http|disabled)
    TLS_DIRECTIVE=""
    ;;
  auto)
    TLS_DIRECTIVE=""
    ;;
  files)
    if [ -z "${TLS_CERT_FILE:-}" ] || [ -z "${TLS_KEY_FILE:-}" ]; then
      echo "TLS_CERT_FILE e TLS_KEY_FILE são obrigatórios quando PROXY_TLS_MODE=files" >&2
      exit 1
    fi
    TLS_DIRECTIVE="  tls ${TLS_CERT_FILE} ${TLS_KEY_FILE}"
    ;;
  *)
    echo "PROXY_TLS_MODE inválido: ${MODE}" >&2
    exit 1
    ;;
esac

{
  echo "{"
  if [ -n "$DEFAULT_SNI" ]; then
    echo "  default_sni ${DEFAULT_SNI}"
  fi
  if [ -n "$EMAIL" ]; then
    echo "  email ${EMAIL}"
  fi
  echo "}"
  echo
  if [ "$MODE" = "off" ] || [ "$MODE" = "http" ] || [ "$MODE" = "disabled" ]; then
    echo "${HTTP_SERVER_ADDRESSES} {"
    echo "  encode gzip zstd"
    echo "  reverse_proxy ${UPSTREAM}"
    echo "  header {"
    echo "    -Server"
    echo "    -Alt-Svc"
    echo "  }"
    echo "}"
  elif [ "$MODE" = "dual" ]; then
    echo "${HTTP_SERVER_ADDRESSES} {"
    echo "  encode gzip zstd"
    echo "  reverse_proxy ${UPSTREAM}"
    echo "  header {"
    echo "    -Server"
    echo "    -Alt-Svc"
    echo "  }"
    echo "}"
    echo
    echo "${SERVER_NAMES} {"
    echo "  encode gzip zstd"
    echo "  reverse_proxy ${UPSTREAM}"
    echo "${TLS_DIRECTIVE}"
    echo "  header {"
    echo "    -Server"
    echo "    -Alt-Svc"
    echo "  }"
    echo "}"
  else
    echo "${HTTP_SERVER_ADDRESSES} {"
    echo "  redir https://{host}${REDIRECT_PORT_SUFFIX}{uri} permanent"
    echo "}"
    echo
    echo "${SERVER_NAMES} {"
    echo "  encode gzip zstd"
    echo "  reverse_proxy ${UPSTREAM}"
    if [ -n "$TLS_DIRECTIVE" ]; then
      echo "${TLS_DIRECTIVE}"
    fi
    echo "  header {"
    echo "    -Server"
    echo "    -Alt-Svc"
    echo "  }"
    echo "}"
  fi
} > /etc/caddy/Caddyfile

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
