#!/bin/sh
set -eu

TLS_UPSTREAM="${EDGE_TLS_UPSTREAM:-proxy:443}"
HTTP_UPSTREAM="${EDGE_HTTP_UPSTREAM:-proxy:80}"
CONFIG_PATH="/tmp/haproxy.cfg"

cat > "${CONFIG_PATH}" <<EOF
global
  log stdout format raw daemon

defaults
  log global
  mode tcp
  option tcplog
  timeout connect 5s
  timeout client 60s
  timeout server 60s

frontend mixed_https
  bind *:443
  tcp-request inspect-delay 5s
  tcp-request content accept if HTTP
  tcp-request content accept if { req.ssl_hello_type 1 }
  use_backend tls_upstream if { req.ssl_hello_type 1 }
  default_backend http_upstream

frontend mixed_http
  bind *:80
  tcp-request inspect-delay 5s
  tcp-request content accept if HTTP
  tcp-request content accept if { req.ssl_hello_type 1 }
  use_backend tls_upstream if { req.ssl_hello_type 1 }
  default_backend http_upstream

backend http_upstream
  mode tcp
  server http1 ${HTTP_UPSTREAM}

backend tls_upstream
  mode tcp
  server tls1 ${TLS_UPSTREAM}
EOF

exec haproxy -W -db -f "${CONFIG_PATH}"
