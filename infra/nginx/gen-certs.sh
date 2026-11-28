#!/usr/bin/env bash
# Generate a self-signed TLS certificate for development.
# For production, replace with a cert from Let's Encrypt or your CA.
set -euo pipefail

CERT_DIR="$(cd "$(dirname "$0")" && pwd)/certs"
mkdir -p "$CERT_DIR"
umask 077
if [[ -e "$CERT_DIR/server.crt" || -e "$CERT_DIR/server.key" ]]; then
  echo "Certificate or key already exists in $CERT_DIR" >&2
  exit 1
fi

openssl req -x509 -nodes -days 3650 \
  -newkey rsa:4096 \
  -keyout "$CERT_DIR/server.key" \
  -out    "$CERT_DIR/server.crt" \
  -subj   "/C=US/ST=CA/L=Phoenix/O=PhoenixCA/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

echo "Self-signed certificate generated in $CERT_DIR"
echo "  server.crt  (public certificate)"
echo "  server.key  (private key – keep secret!)"

