#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_ENV="${ROOT_DIR}/.env.vm.generated"

detect_ip() {
  ip route get 1.1.1.1 2>/dev/null | awk '
    {
      for (i = 1; i <= NF; i++) {
        if ($i == "src") {
          print $(i + 1)
          exit
        }
      }
    }
  '
}

BASE_ENV="${ROOT_DIR}/.env.production"
if [ ! -f "$BASE_ENV" ]; then
  BASE_ENV="${ROOT_DIR}/.env.production.example"
fi

PUBLIC_IP="${BOTLEVA_PUBLIC_IP:-$(detect_ip)}"
if [ -z "$PUBLIC_IP" ]; then
  echo "Nao foi possivel detectar o IP principal da VM." >&2
  exit 1
fi

PROJECT_NAME="${COMPOSE_PROJECT_NAME:-botleva-vm}"
HTTP_PORT="${HTTP_PORT:-80}"
HTTPS_PORT="${HTTPS_PORT:-443}"
TLS_MODE="${BOTLEVA_TLS_MODE:-files}"
CERT_DIR="${ROOT_DIR}/docker/proxy/certs/generated/vm"
EXTRA_SERVER_NAMES="${BOTLEVA_EXTRA_SERVER_NAMES:-}"
PUBLIC_HOST="${BOTLEVA_PUBLIC_HOST:-}"
PUBLIC_APP_URL_OVERRIDE="${BOTLEVA_PUBLIC_APP_URL:-}"
PUBLIC_EMBED_URL_OVERRIDE="${BOTLEVA_PUBLIC_EMBED_URL:-}"

build_url() {
  local scheme="$1"
  local host="$2"
  local port="$3"

  if [ "$scheme" = "http" ] && [ "$port" = "80" ]; then
    printf '%s://%s' "$scheme" "$host"
    return
  fi

  if [ "$scheme" = "https" ] && [ "$port" = "443" ]; then
    printf '%s://%s' "$scheme" "$host"
    return
  fi

  printf '%s://%s:%s' "$scheme" "$host" "$port"
}

extract_host() {
  local value="$1"

  if [ -z "$value" ]; then
    return
  fi

  value="${value#*://}"
  value="${value%%/*}"

  if printf '%s' "$value" | grep -q '^\['; then
    printf '%s' "$value" | sed -E 's/^\[([^]]+)\](?::[0-9]+)?$/\1/'
    return
  fi

  printf '%s' "$value" | sed -E 's/:([0-9]+)$//'
}

is_ipv4() {
  printf '%s' "$1" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'
}

generate_files_cert() {
  local cert_dir="$1"
  local server_names_csv="$2"
  local hosts_file="${cert_dir}/hosts.txt"
  local config_file="${cert_dir}/openssl.cnf"

  mkdir -p "$cert_dir"

  if [ -f "$hosts_file" ] && [ -f "${cert_dir}/rootCA.crt" ] && [ -f "${cert_dir}/rootCA.key" ] && [ -f "${cert_dir}/server.crt" ] && [ -f "${cert_dir}/server.key" ]; then
    if [ "$(cat "$hosts_file")" = "$server_names_csv" ]; then
      return
    fi
  fi

  local alt_names=""
  local dns_index=1
  local ip_index=1
  IFS=',' read -r -a host_items <<< "$server_names_csv"
  for item in "${host_items[@]}"; do
    local host
    host="$(printf '%s' "$item" | xargs)"
    if [ -z "$host" ]; then
      continue
    fi

    if printf '%s' "$host" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'; then
      alt_names="${alt_names}IP.${ip_index} = ${host}\n"
      ip_index=$((ip_index + 1))
    else
      alt_names="${alt_names}DNS.${dns_index} = ${host}\n"
      dns_index=$((dns_index + 1))
    fi
  done

  cat > "$config_file" <<EOF
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = req_distinguished_name
req_extensions = v3_req
x509_extensions = v3_ca

[req_distinguished_name]
CN = BotLeva Proxy

[v3_ca]
basicConstraints = critical, CA:TRUE
keyUsage = critical, cRLSign, keyCertSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer

[v3_req]
basicConstraints = CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names

[alt_names]
$(printf '%b' "$alt_names")
EOF

  printf '%s' "$server_names_csv" > "$hosts_file"

  docker run --rm -v "${cert_dir}:/work" alpine:3.20 sh -lc '
    set -e
    apk add --no-cache openssl >/dev/null
    if [ ! -f /work/rootCA.key ] || [ ! -f /work/rootCA.crt ]; then
      openssl genrsa -out /work/rootCA.key 4096
      openssl req -x509 -new -nodes -key /work/rootCA.key -sha256 -days 3650 -out /work/rootCA.crt -subj "/CN=BotLeva Root CA" -config /work/openssl.cnf -extensions v3_ca
    fi
    openssl genrsa -out /work/server.key 2048
    openssl req -new -key /work/server.key -out /work/server.csr -config /work/openssl.cnf
    openssl x509 -req -in /work/server.csr -CA /work/rootCA.crt -CAkey /work/rootCA.key -CAcreateserial -out /work/server.crt -days 825 -sha256 -extensions v3_req -extfile /work/openssl.cnf
    rm -f /work/server.csr
  '
}

APP_SCHEME="http"
APP_PORT="$HTTP_PORT"

if [ "$TLS_MODE" = "auto" ] || [ "$TLS_MODE" = "files" ] || [ "$TLS_MODE" = "internal" ] || [ "$TLS_MODE" = "dual" ]; then
  APP_SCHEME="https"
  APP_PORT="$HTTPS_PORT"
fi

URL_HOST="$PUBLIC_IP"
if [ -n "$PUBLIC_HOST" ]; then
  URL_HOST="$PUBLIC_HOST"
fi

PUBLIC_APP_URL="${PUBLIC_APP_URL_OVERRIDE:-$(build_url "$APP_SCHEME" "$URL_HOST" "$APP_PORT")}"

if [ -n "$PUBLIC_EMBED_URL_OVERRIDE" ]; then
  PUBLIC_EMBED_URL="$PUBLIC_EMBED_URL_OVERRIDE"
elif [ "$TLS_MODE" = "off" ] || [ "$TLS_MODE" = "http" ] || [ "$TLS_MODE" = "disabled" ] || [ "$TLS_MODE" = "dual" ]; then
  PUBLIC_EMBED_URL="$(build_url "http" "$URL_HOST" "$HTTP_PORT")"
else
  PUBLIC_EMBED_URL="$(build_url "https" "$URL_HOST" "$HTTPS_PORT")"
fi

PUBLIC_APP_HOST="$(extract_host "$PUBLIC_APP_URL")"
PUBLIC_EMBED_HOST="$(extract_host "$PUBLIC_EMBED_URL")"

if [ "$TLS_MODE" = "auto" ]; then
  if [ -z "$PUBLIC_EMBED_HOST" ] || is_ipv4 "$PUBLIC_EMBED_HOST"; then
    echo "BOTLEVA_TLS_MODE=auto exige um hostname/dominio publico em BOTLEVA_PUBLIC_HOST ou BOTLEVA_PUBLIC_EMBED_URL." >&2
    exit 1
  fi
fi

SERVER_NAMES="localhost,127.0.0.1,$PUBLIC_IP"
for extra_name in "$PUBLIC_HOST" "$PUBLIC_APP_HOST" "$PUBLIC_EMBED_HOST"; do
  if [ -n "$extra_name" ] && ! printf ',%s,' "$SERVER_NAMES" | grep -Fq ",${extra_name},"; then
    SERVER_NAMES="${SERVER_NAMES},${extra_name}"
  fi
done

if [ -n "$EXTRA_SERVER_NAMES" ]; then
  SERVER_NAMES="${SERVER_NAMES},${EXTRA_SERVER_NAMES}"
fi

if [ "$TLS_MODE" = "files" ]; then
  generate_files_cert "${CERT_DIR}" "${SERVER_NAMES}"
fi

env \
  BOTLEVA_PROJECT_NAME="$PROJECT_NAME" \
  BOTLEVA_HTTP_PORT="$HTTP_PORT" \
  BOTLEVA_HTTPS_PORT="$HTTPS_PORT" \
  BOTLEVA_PROXY_TLS_MODE="$TLS_MODE" \
  BOTLEVA_PROXY_SERVER_NAMES="$SERVER_NAMES" \
  BOTLEVA_PUBLIC_APP_URL="$PUBLIC_APP_URL" \
  BOTLEVA_PUBLIC_EMBED_URL="$PUBLIC_EMBED_URL" \
  BOTLEVA_TLS_CERT_FILE="${BOTLEVA_TLS_CERT_FILE:-/certs/generated/vm/server.crt}" \
  BOTLEVA_TLS_KEY_FILE="${BOTLEVA_TLS_KEY_FILE:-/certs/generated/vm/server.key}" \
  awk -F= '
  /^[[:space:]]*#/ { next }
  NF >= 2 {
    key=$1
    sub(/^[[:space:]]+/, "", key)
    sub(/[[:space:]]+$/, "", key)
    value=substr($0, index($0, "=") + 1)
    values[key]=value
  }
  END {
    values["COMPOSE_PROJECT_NAME"]=ENVIRON["BOTLEVA_PROJECT_NAME"]
    values["HTTP_PORT"]=ENVIRON["BOTLEVA_HTTP_PORT"]
    values["HTTPS_PORT"]=ENVIRON["BOTLEVA_HTTPS_PORT"]
    values["PROXY_TLS_MODE"]=ENVIRON["BOTLEVA_PROXY_TLS_MODE"]
    values["PROXY_SERVER_NAMES"]=ENVIRON["BOTLEVA_PROXY_SERVER_NAMES"]
    values["PUBLIC_APP_URL"]=ENVIRON["BOTLEVA_PUBLIC_APP_URL"]
    values["PUBLIC_EMBED_URL"]=ENVIRON["BOTLEVA_PUBLIC_EMBED_URL"]
    values["TLS_CERT_FILE"]=ENVIRON["BOTLEVA_TLS_CERT_FILE"]
    values["TLS_KEY_FILE"]=ENVIRON["BOTLEVA_TLS_KEY_FILE"]
    values["VITE_PUBLIC_APP_URL"]=""

    for (key in values) {
      print key "=" values[key]
    }
  }
' "$BASE_ENV" | sort > "$OUTPUT_ENV"

cd "$ROOT_DIR"
docker compose --env-file "$OUTPUT_ENV" up --build -d

echo
echo "BotLeva VM ativo."
echo "Aplicacao: $PUBLIC_APP_URL"
echo "Embed publico: $PUBLIC_EMBED_URL"
if [ "$TLS_MODE" = "files" ]; then
  echo "Root CA para instalar nos clientes: ${CERT_DIR}/rootCA.crt"
fi
echo "Env gerado: $OUTPUT_ENV"
